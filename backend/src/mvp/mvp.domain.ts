import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type {
  Change,
  ContactRequest,
  Journey,
  Me,
  Participant,
  Path,
  Profile,
  State,
  StoredJourney,
} from './mvp.types.js';
import { coordinate, number, object, path, requestId, text } from './mvp.validation.js';

const now = () => new Date().toISOString();
function withoutUser<T extends { userId: string }>(value: T): Omit<T, 'userId'> {
  const result = { ...value };
  const { userId } = result;
  void userId;
  delete (result as Partial<T>).userId;
  return result;
}
const publicProfile = ({
  id,
  name,
  age,
  avatar,
  verified,
  points,
  completed,
}: Profile): Profile => ({ id, name, age, avatar, verified, points, completed });
export const initialState = (): State => ({
  version: 1,
  profiles: [
    ['camille', 'Camille', 23],
    ['alice', 'Alice', 24],
    ['noah', 'Noah', 25],
    ['lou', 'Lou', 22],
  ].map(([id, name, age]) => ({
    id: String(id),
    name: String(name),
    age: Number(age),
    avatar: '/assets/branding/mascot.svg',
    // Alice : identité vérifiée par carte nationale d'identité.
    verified: id === 'alice',
    points: 0,
    completed: 0,
    demo: true,
    blockedIds: [],
    preferences: {},
  })),
  journeys: [],
  notices: [],
  reports: [],
  reviews: [],
  contacts: [],
  requests: [],
  commands: {},
});
export class MvpDomain {
  readonly changes: Change[] = [];
  constructor(
    private readonly state: State,
    readonly userId: string,
  ) {}
  me(): Me {
    const me = this.state.profiles.find((p) => p.id === this.userId);
    if (!me) throw new ForbiddenException('Profil indisponible.');
    return structuredClone(me);
  }
  /** Crée le profil de l'utilisateur courant (inscription). */
  register(name: string, age: number): Me {
    if (this.state.profiles.some((p) => p.id === this.userId))
      throw new ConflictException('Profil déjà existant.');
    this.state.profiles.push({
      id: this.userId,
      name,
      age,
      avatar: '/assets/branding/mascot.svg',
      verified: false,
      points: 0,
      completed: 0,
      demo: true,
      blockedIds: [],
      preferences: {},
    });
    return this.me();
  }
  profiles(): Profile[] {
    return this.state.profiles
      .filter((p) => p.id === this.userId || !this.blocked(p.id))
      .map(publicProfile);
  }
  private profile(id: string): Me {
    const p = this.state.profiles.find((p) => p.id === id);
    if (!p) throw new BadRequestException('Participant inconnu.');
    return p;
  }
  private blocked(id: string) {
    return (
      this.profile(this.userId).blockedIds.includes(id) ||
      this.profile(id).blockedIds.includes(this.userId)
    );
  }
  private notify(
    users: string[],
    kind: string,
    title: string,
    body: string,
    journeyId?: string,
    contactRequestId?: string,
  ) {
    for (const userId of new Set(users)) {
      this.state.notices.push({
        id: randomUUID(),
        userId,
        kind,
        title,
        body,
        journeyId,
        contactRequestId,
        read: false,
        createdAt: now(),
      });
    }
    this.changes.push({ users, resource: 'notifications' });
  }
  private command(body: Record<string, unknown>, scope: string, fn: () => string): string {
    const key = `${this.userId}:${requestId(body.requestId)}`;
    const fingerprint = createHash('sha256').update(JSON.stringify({ scope, body })).digest('hex');
    const previous = this.state.commands[key];
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConflictException('Identifiant déjà utilisé pour une autre action.');
      return previous.resourceId;
    }
    const resourceId = fn();
    this.state.commands[key] = { fingerprint, resourceId };
    return resourceId;
  }
  private stored(id: string): StoredJourney {
    const j = this.state.journeys.find((j) => j.id === id);
    if (!j) throw new NotFoundException('Trajet introuvable.');
    if (!j.participants.some((p) => p.profile.id === this.userId))
      throw new ForbiddenException('Ce trajet est privé.');
    if (j.status === 'pending' && Date.parse(j.expiresAt) <= Date.now()) {
      j.status = 'expired';
      j.revision++;
      this.notify(
        j.participants.map((p) => p.profile.id),
        'expired',
        'Demande expirée',
        'La demande a expiré.',
        j.id,
      );
      this.changes.push({
        users: j.participants.map((p) => p.profile.id),
        resource: 'journeys',
        id: j.id,
      });
    }
    return j;
  }
  private view(j: StoredJourney): Journey {
    const { privatePaths, ...shared } = j;
    return structuredClone({
      ...shared,
      // Profils publics à jour (prénom, statut de vérification) plutôt que la copie de création.
      participants: shared.participants.map((p) => ({
        ...p,
        profile: publicProfile(
          this.state.profiles.find((profile) => profile.id === p.profile.id) ?? p.profile,
        ),
      })),
      myBefore: privatePaths[this.userId]?.before ?? null,
      myAfter: privatePaths[this.userId]?.after ?? null,
    });
  }
  getJourney(id: string): Journey {
    return this.view(this.stored(id));
  }
  listJourneys(): Journey[] {
    return this.state.journeys
      .filter((j) => j.participants.some((p) => p.profile.id === this.userId))
      .map((j) => this.getJourney(j.id))
      .reverse();
  }
  createJourney(value: unknown): Journey {
    const b = object(value);
    const id = this.command(b, 'journey:create', () => {
      if (
        !Array.isArray(b.participantIds) ||
        b.participantIds.length < 1 ||
        b.participantIds.length > 3 ||
        new Set(b.participantIds).size !== b.participantIds.length
      )
        throw new BadRequestException('Choisis un à trois accompagnateurs distincts.');
      const ids = b.participantIds.map((id) => text(id, 'Participant', 50));
      if (ids.includes(this.userId)) throw new BadRequestException('Tu es déjà dans ce trajet.');
      ids.forEach((id) => {
        this.profile(id);
        if (this.blocked(id)) throw new ForbiddenException('Accompagnement indisponible.');
      });
      const shared = path(b.shared)!;
      const before = path(b.before, true);
      const after = path(b.after, true);
      const departureAt = text(b.departureAt, 'Départ', 40);
      const departure = Date.parse(departureAt);
      if (
        !Number.isFinite(departure) ||
        departure < Date.now() - 86400000 ||
        departure > Date.now() + 30 * 86400000
      )
        throw new BadRequestException('Date de départ invalide.');
      if (
        this.state.journeys.filter(
          (j) => j.ownerId === this.userId && ['pending', 'accepted', 'shared'].includes(j.status),
        ).length >= 30
      )
        throw new ConflictException('Trop de trajets actifs.');
      const createdAt = now();
      const id = randomUUID();
      const participants: Participant[] = [this.userId, ...ids].map((id) => ({
        profile: publicProfile(this.profile(id)),
        accepted: id === this.userId,
        arrived: false,
        confirmed: false,
        stage: 'preparing',
        etaSeconds: null,
        updatedAt: createdAt,
      }));
      this.state.journeys.push({
        id,
        revision: 1,
        ownerId: this.userId,
        status: 'pending',
        participants,
        meeting: { lng: shared.coordinates[0][0], lat: shared.coordinates[0][1] },
        separation: shared.destination,
        shared,
        privatePaths: { [this.userId]: { before, after } },
        departureAt: new Date(departure).toISOString(),
        createdAt,
        expiresAt: new Date(
          Math.max(Date.now() + 30 * 60000, departure + 30 * 60000),
        ).toISOString(),
        startedAt: null,
        meetingProposal: null,
        demo: true,
      });
      this.notify(
        ids,
        'request',
        'Nouvelle demande de trajet',
        `${this.profile(this.userId).name} souhaite marcher avec toi.`,
        id,
      );
      this.changes.push({ users: [this.userId, ...ids], resource: 'journeys', id });
      return id;
    });
    return this.getJourney(id);
  }
  replayAction(id: string, value: unknown): Journey | null {
    const body = object(value);
    const journey = this.stored(id);
    const key = `${this.userId}:${requestId(body.requestId)}`;
    const previous = this.state.commands[key];
    if (!previous) return null;
    const fingerprint = createHash('sha256')
      .update(JSON.stringify({ scope: `journey:${id}`, body }))
      .digest('hex');
    if (previous.fingerprint !== fingerprint)
      throw new ConflictException('Identifiant déjà utilisé pour une autre action.');
    return this.view(journey);
  }
  action(id: string, value: unknown, validatedMeetingRoute?: Path): Journey {
    const b = object(value);
    const j = this.stored(id);
    this.command(b, `journey:${id}`, () => {
      this.transition(j, this.userId, text(b.action, 'Action', 40), b, validatedMeetingRoute);
      return id;
    });
    return this.view(j);
  }
  private transition(
    j: StoredJourney,
    userId: string,
    action: string,
    b: Record<string, unknown>,
    validatedMeetingRoute?: Path,
  ) {
    const p = j.participants.find((p) => p.profile.id === userId)!;
    const users = j.participants.map((p) => p.profile.id);
    const requireState = (allowed: boolean) => {
      if (!allowed) throw new ConflictException('Cette action n’est pas disponible à cette étape.');
    };
    const active = () => requireState(j.status === 'accepted');
    let title: string;
    let body = `${p.profile.name} a mis à jour son trajet.`;
    switch (action) {
      case 'accept':
        requireState(j.status === 'pending' || j.status === 'accepted');
        if (p.accepted) return;
        if (
          this.state.profiles.some(
            (profile) =>
              j.participants.some((participant) => participant.profile.id === profile.id) &&
              profile.blockedIds.some((id) => users.includes(id)),
          )
        )
          throw new ForbiddenException('Accompagnement indisponible.');
        p.accepted = true;
        if (j.participants.every((x) => x.accepted)) j.status = 'accepted';
        title = 'Demande acceptée';
        break;
      case 'decline':
        if (j.ownerId === userId)
          throw new ForbiddenException('Annule ta demande pour la retirer.');
        if (j.status === 'declined') return;
        requireState(j.status === 'pending');
        j.status = 'declined';
        title = 'Demande refusée';
        break;
      case 'cancel':
        if (j.ownerId !== userId)
          throw new ForbiddenException(
            'Seul le demandeur peut annuler le groupe. Tu peux quitter le trajet.',
          );
        if (j.status === 'cancelled') return;
        requireState(['pending', 'accepted'].includes(j.status));
        j.status = 'cancelled';
        title = 'Trajet annulé';
        break;
      case 'start_meeting':
        active();
        if (p.stage === 'to_meeting' || p.stage === 'waiting') return;
        requireState(p.stage === 'preparing');
        if (b.before !== undefined) {
          const before = path(b.before, true);
          if (
            before &&
            (Math.abs(before.destination.lng - j.meeting.lng) > 0.0001 ||
              Math.abs(before.destination.lat - j.meeting.lat) > 0.0001)
          )
            throw new BadRequestException('La portion doit rejoindre le point de rencontre.');
          j.privatePaths[userId] = { before, after: j.privatePaths[userId]?.after ?? null };
        }
        p.stage = 'to_meeting';
        title = 'En route vers le rendez-vous';
        break;
      case 'arrive_meeting':
        active();
        if (p.arrived) return;
        requireState(p.stage === 'to_meeting' || p.stage === 'preparing');
        p.arrived = true;
        p.stage = 'waiting';
        p.etaSeconds = 0;
        title = 'Arrivée au rendez-vous';
        break;
      case 'confirm_presence':
        active();
        if (p.confirmed) return;
        requireState(j.participants.every((x) => x.arrived && x.stage === 'waiting'));
        p.confirmed = true;
        title = 'Présence confirmée';
        body = `${p.profile.name} a confirmé volontairement la présence du groupe.`;
        break;
      case 'start_shared':
        if (j.startedAt) return;
        active();
        if (
          this.state.profiles.some(
            (profile) =>
              users.includes(profile.id) && profile.blockedIds.some((id) => users.includes(id)),
          )
        )
          throw new ForbiddenException('Accompagnement indisponible après un blocage.');
        requireState(
          !j.meetingProposal &&
            j.participants.every(
              (x) => x.accepted && x.arrived && x.confirmed && x.stage === 'waiting',
            ),
        );
        j.status = 'shared';
        j.startedAt = now();
        j.participants.forEach((x) => {
          x.stage = 'shared';
          x.updatedAt = j.startedAt!;
        });
        title = 'Le trajet ensemble commence';
        body = 'Tous les participants ont confirmé leur présence.';
        break;
      case 'arrive_separation':
        requireState(j.startedAt !== null);
        if (['separated', 'solo', 'arrived'].includes(p.stage)) return;
        requireState(p.stage === 'shared');
        p.stage = 'separated';
        title = 'Fin de la portion accompagnée';
        break;
      case 'start_solo':
        if (p.stage === 'arrived') {
          if (b.after !== undefined)
            throw new ConflictException('Le trajet individuel est déjà terminé.');
          return;
        }
        if (p.stage === 'solo') {
          if (b.after === undefined) return;
          if (j.privatePaths[userId]?.after)
            throw new ConflictException('Un itinéraire privé est déjà enregistré.');
          const after = path(b.after, true);
          if (!after) return;
          j.privatePaths[userId] = { before: j.privatePaths[userId]?.before ?? null, after };
          p.updatedAt = now();
          j.revision++;
          // Recovery only attaches the caller's missing route; the stage did not change.
          this.changes.push({ users: [userId], resource: 'journeys', id: j.id });
          return;
        }
        requireState(
          p.stage === 'separated' ||
            p.stage === 'left' ||
            ['declined', 'cancelled', 'expired'].includes(j.status),
        );
        if (b.after !== undefined)
          j.privatePaths[userId] = {
            before: j.privatePaths[userId]?.before ?? null,
            after: path(b.after, true),
          };
        p.stage = 'solo';
        title = 'Dernière portion individuelle';
        break;
      case 'arrive_destination':
        if (p.stage === 'arrived') return;
        requireState(
          p.stage === 'solo' || (p.stage === 'separated' && !j.privatePaths[userId]?.after),
        );
        p.stage = 'arrived';
        if (j.startedAt) {
          const profile = this.profile(userId);
          profile.completed++;
          profile.points += 10;
        }
        if (j.participants.every((x) => x.stage === 'arrived' || x.stage === 'left'))
          j.status = 'completed';
        title = 'Arrivée confirmée';
        body = `${p.profile.name} a confirmé son arrivée, sans partager sa destination.`;
        break;
      case 'leave':
        if (p.stage === 'left') return;
        requireState(p.stage !== 'arrived' && j.status !== 'completed');
        p.stage = 'left';
        p.confirmed = false;
        if (!j.startedAt && ['pending', 'accepted'].includes(j.status)) j.status = 'cancelled';
        title = 'Accompagnement interrompu';
        body = `${p.profile.name} poursuit seul. Chaque participant peut terminer son itinéraire individuellement.`;
        break;
      case 'delay':
        active();
        requireState(['preparing', 'to_meeting', 'waiting'].includes(p.stage));
        p.etaSeconds = number(b.etaSeconds, 0, 86400);
        title = 'Heure d’arrivée mise à jour';
        break;
      case 'propose_meeting':
        active();
        requireState(j.participants.every((x) => !['left', 'solo', 'arrived'].includes(x.stage)));
        if (!validatedMeetingRoute)
          throw new ConflictException('Un nouvel itinéraire piéton validé est nécessaire.');
        j.meetingProposal = {
          point: coordinate(b.point),
          approvedIds: [userId],
          shared: structuredClone(validatedMeetingRoute),
        };
        title = 'Nouveau point de rencontre proposé';
        body = 'Chaque participant doit approuver ce changement.';
        break;
      case 'approve_meeting':
        active();
        requireState(!!j.meetingProposal);
        if (!j.meetingProposal!.shared)
          throw new ConflictException(
            'Cette ancienne proposition doit être recalculée avant approbation.',
          );
        if (j.meetingProposal!.approvedIds.includes(userId)) return;
        j.meetingProposal!.approvedIds.push(userId);
        if (j.participants.every((x) => j.meetingProposal!.approvedIds.includes(x.profile.id))) {
          j.meeting = j.meetingProposal!.point;
          j.shared = structuredClone(j.meetingProposal!.shared);
          j.meetingProposal = null;
          // Never splice a new point into an old route. Each participant calculates
          // a fresh private approach from their own position before starting again.
          Object.values(j.privatePaths).forEach((paths) => {
            paths.before = null;
          });
          j.participants.forEach((x) => {
            x.arrived = false;
            x.confirmed = false;
            x.stage = 'preparing';
            x.etaSeconds = null;
          });
        }
        title = 'Point de rencontre approuvé';
        break;
      default:
        throw new BadRequestException('Action inconnue.');
    }
    p.updatedAt = now();
    j.revision++;
    if (action !== 'delay') this.notify(users, action, title, body, j.id);
    this.changes.push({ users, resource: 'journeys', id: j.id });
  }
  demo(id: string, value: unknown): Journey {
    const b = object(value);
    const j = this.stored(id);
    if (j.ownerId !== this.userId)
      throw new ForbiddenException('Simulation réservée au demandeur.');
    this.command(b, `demo:${id}`, () => {
      const action = text(b.action, 'Simulation', 20);
      if (!['accept', 'decline', 'arrive', 'confirm'].includes(action))
        throw new BadRequestException('Simulation inconnue.');
      const others = j.participants.filter((p) => p.profile.id !== this.userId);
      if (action === 'decline') {
        this.transition(j, others[0].profile.id, 'decline', {});
        return id;
      }
      for (const p of others) {
        if (action === 'arrive' && !p.arrived && j.status === 'accepted')
          this.transition(j, p.profile.id, 'start_meeting', {});
        this.transition(
          j,
          p.profile.id,
          action === 'arrive'
            ? 'arrive_meeting'
            : action === 'confirm'
              ? 'confirm_presence'
              : action,
          {},
        );
      }
      return id;
    });
    return this.view(j);
  }
  listNotices() {
    return this.state.notices
      .filter((n) => n.userId === this.userId)
      .slice(-200)
      .reverse()
      .map(withoutUser);
  }
  readNotice(id: string) {
    const n = this.state.notices.find((n) => n.id === id);
    if (!n) throw new NotFoundException('Notification introuvable.');
    if (n.userId !== this.userId) throw new ForbiddenException();
    n.read = true;
    this.changes.push({ users: [this.userId], resource: 'notifications', id });
    return withoutUser(n);
  }
  listReports() {
    return this.state.reports
      .filter((r) => r.userId === this.userId)
      .reverse()
      .map(withoutUser);
  }
  mapReports() {
    return this.state.reports.slice(-200).map(({ id, category, location }) => ({
      id,
      category,
      location: {
        lng: Math.round(location.lng * 1000) / 1000,
        lat: Math.round(location.lat * 1000) / 1000,
      },
    }));
  }
  createReport(value: unknown) {
    const b = object(value);
    const id = this.command(b, 'report:create', () => {
      const category = text(b.category, 'Catégorie', 60);
      if (!/^[\p{L}\p{N}_ '’-]+$/u.test(category))
        throw new BadRequestException('Catégorie invalide.');
      const report = {
        id: randomUUID(),
        userId: this.userId,
        category,
        comment: text(b.comment ?? '', 'Commentaire', 1000, true),
        location: coordinate(b.location),
        createdAt: now(),
        status: 'recorded' as const,
      };
      this.state.reports.push(report);
      this.notify(
        [this.userId],
        'report',
        'Signalement enregistré',
        'Ton signalement a été enregistré.',
      );
      this.changes.push({ users: [this.userId], resource: 'reports', id: report.id });
      return report.id;
    });
    return this.listReports().find((r) => r.id === id)!;
  }
  private social(journeyId: unknown, participantId: unknown) {
    const j = this.stored(text(journeyId, 'Trajet', 100));
    const id = text(participantId, 'Participant', 50);
    const p = j.participants.find((p) => p.profile.id === id);
    const mine = j.participants.find((p) => p.profile.id === this.userId)!;
    if (!p || id === this.userId) throw new BadRequestException('Accompagnateur invalide.');
    if (!j.startedAt || !['separated', 'solo', 'arrived', 'left'].includes(mine.stage))
      throw new ConflictException('Termine d’abord la portion accompagnée.');
    if (this.blocked(id)) throw new ForbiddenException('Contact indisponible.');
    return { j, p };
  }
  createReview(value: unknown) {
    const b = object(value);
    const id = this.command(b, 'review:create', () => {
      const { j, p } = this.social(b.journeyId, b.participantId);
      const stars = number(b.stars, 1, 5);
      if (!Number.isInteger(stars)) throw new BadRequestException('Note entière requise.');
      if (
        this.state.reviews.some(
          (r) =>
            r.userId === this.userId && r.journeyId === j.id && r.participantId === p.profile.id,
        )
      )
        throw new ConflictException('Cet accompagnement a déjà été évalué.');
      const r = {
        id: randomUUID(),
        userId: this.userId,
        journeyId: j.id,
        participantId: p.profile.id,
        stars,
        comment: text(b.comment ?? '', 'Commentaire', 1000, true),
        createdAt: now(),
      };
      this.state.reviews.push(r);
      return r.id;
    });
    return this.listReviews().find((r) => r.id === id)!;
  }
  listReviews() {
    return this.state.reviews.filter((r) => r.userId === this.userId).map(withoutUser);
  }
  createContactRequest(value: unknown) {
    const b = object(value);
    const id = this.command(b, 'contact:create', () => {
      const { j, p } = this.social(b.journeyId, b.participantId);
      if (
        this.state.requests.some(
          (r) => r.from.id === this.userId && r.to.id === p.profile.id && r.journeyId === j.id,
        )
      )
        throw new ConflictException('Une demande existe déjà pour ce trajet.');
      const r: ContactRequest = {
        id: randomUUID(),
        journeyId: j.id,
        from: publicProfile(this.profile(this.userId)),
        to: publicProfile(this.profile(p.profile.id)),
        message: text(b.message, 'Message', 500),
        status: 'pending',
        createdAt: now(),
      };
      this.state.requests.push(r);
      this.notify(
        [p.profile.id],
        'contact',
        'Une demande de contact',
        `${r.from.name} souhaite garder le contact.`,
        j.id,
        r.id,
      );
      this.changes.push({ users: [this.userId, p.profile.id], resource: 'contacts', id: r.id });
      return r.id;
    });
    return this.listContactRequests().find((r) => r.id === id)!;
  }
  listContactRequests() {
    return this.state.requests
      .filter(
        (r) =>
          (r.from.id === this.userId || r.to.id === this.userId) &&
          !this.blocked(r.from.id === this.userId ? r.to.id : r.from.id),
      )
      .reverse();
  }
  respondContact(id: string, value: unknown) {
    const b = object(value);
    if (typeof b.accept !== 'boolean') throw new BadRequestException('Réponse invalide.');
    const r = this.state.requests.find((r) => r.id === id);
    if (!r) throw new NotFoundException();
    if (r.to.id !== this.userId || this.blocked(r.from.id)) throw new ForbiddenException();
    if (r.status !== 'pending') return r;
    r.status = b.accept ? 'accepted' : 'declined';
    this.notify(
      [r.from.id],
      'contact_response',
      b.accept ? 'Demande de contact acceptée' : 'Demande de contact refusée',
      'Les coordonnées personnelles restent privées.',
      r.journeyId,
      r.id,
    );
    this.changes.push({ users: [r.from.id, r.to.id], resource: 'contacts', id });
    return r;
  }
  listTrustedContacts() {
    return this.state.contacts.filter((c) => c.userId === this.userId).map(withoutUser);
  }
  private contactData(value: unknown) {
    const b = object(value);
    const name = text(b.name, 'Nom', 80);
    const phone = text(b.phone, 'Téléphone', 30);
    if (!/^\+?[\d\s().-]{6,25}$/u.test(phone) || phone.replace(/\D/gu, '').length < 6)
      throw new BadRequestException('Téléphone invalide.');
    return { name, phone };
  }
  createTrustedContact(value: unknown) {
    if (this.listTrustedContacts().length >= 20)
      throw new ConflictException('Maximum 20 contacts.');
    const data = this.contactData(value);
    const c = { id: randomUUID(), userId: this.userId, ...data };
    this.state.contacts.push(c);
    this.changes.push({ users: [this.userId], resource: 'contacts', id: c.id });
    return { id: c.id, ...data };
  }
  updateTrustedContact(id: string, value: unknown) {
    const c = this.state.contacts.find((c) => c.id === id);
    if (!c) throw new NotFoundException();
    if (c.userId !== this.userId) throw new ForbiddenException();
    Object.assign(c, this.contactData(value));
    this.changes.push({ users: [this.userId], resource: 'contacts', id });
    return { id: c.id, name: c.name, phone: c.phone };
  }
  deleteTrustedContact(id: string) {
    const c = this.state.contacts.find((c) => c.id === id);
    if (!c) throw new NotFoundException();
    if (c.userId !== this.userId) throw new ForbiddenException();
    this.state.contacts = this.state.contacts.filter((c) => c.id !== id);
    this.changes.push({ users: [this.userId], resource: 'contacts', id });
    return { deleted: true };
  }
  updateMe(value: unknown) {
    const b = object(value);
    const me = this.profile(this.userId);
    if (b.name !== undefined) me.name = text(b.name, 'Prénom', 40);
    if (b.preferences !== undefined) {
      const preferences = object(b.preferences);
      if (JSON.stringify(preferences).length > 4000)
        throw new BadRequestException('Préférences trop longues.');
      for (const key of Object.keys(preferences))
        if (['__proto__', 'constructor', 'prototype'].includes(key))
          throw new BadRequestException('Préférence invalide.');
      me.preferences = structuredClone(preferences);
    }
    return this.me();
  }
  block(id: string) {
    this.profile(id);
    if (id === this.userId) throw new BadRequestException();
    const me = this.profile(this.userId);
    if (!me.blockedIds.includes(id)) me.blockedIds.push(id);
    this.state.requests
      .filter(
        (r) =>
          r.status === 'pending' &&
          ((r.from.id === this.userId && r.to.id === id) ||
            (r.to.id === this.userId && r.from.id === id)),
      )
      .forEach((r) => (r.status = 'declined'));
    this.changes.push({ users: [this.userId, id], resource: 'contacts' });
    return this.me();
  }
  unblock(id: string) {
    const me = this.profile(this.userId);
    me.blockedIds = me.blockedIds.filter((x) => x !== id);
    return this.me();
  }
}
