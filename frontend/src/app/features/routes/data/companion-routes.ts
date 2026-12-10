import type { Profile } from '../../../core/mvp/mvp.models';
import { distanceBetween, WalkingRoute, WalkingCoordinate } from './walking-route';

export type CompanionKind = 'any' | 'person' | 'group';
export type CompanionGender = 'woman' | 'man' | 'nonbinary';
export interface CompanionPreferences {
  identity: 'any' | 'verified' | 'unverified';
  minAge: number | null;
  maxAge: number | null;
  gender: 'any' | CompanionGender;
  maxBefore: number | null;
  maxAfter: number | null;
  minimumShare: number | null;
}
export const EMPTY_PREFERENCES: CompanionPreferences = {
  identity: 'any',
  minAge: null,
  maxAge: null,
  gender: 'any',
  maxBefore: null,
  maxAfter: null,
  minimumShare: null,
};
export function validatePreferences(preferences: CompanionPreferences): void {
  for (const [value, max, label] of [
    [preferences.minAge, 120, 'âge minimum'],
    [preferences.maxAge, 120, 'âge maximum'],
    [preferences.maxBefore, 100000, 'distance avant la rencontre'],
    [preferences.maxAfter, 100000, 'distance après la séparation'],
    [preferences.minimumShare, 100, 'pourcentage partagé'],
  ] as const) {
    if (
      value !== null &&
      (!Number.isFinite(value) || value < 0 || value > max || !Number.isInteger(value))
    )
      throw new Error(`Vérifiez le champ ${label} : entre 0 et ${max}, ou laissez-le vide.`);
  }
  if (
    preferences.minAge !== null &&
    preferences.maxAge !== null &&
    preferences.minAge > preferences.maxAge
  )
    throw new Error('L’âge minimum ne peut pas dépasser l’âge maximum.');
}
export function matchesPreferences(
  offer: CompanionOffer,
  preferences: CompanionPreferences,
): boolean {
  return (
    (preferences.maxBefore === null || offer.soloBeforeDistance <= preferences.maxBefore + 1e-6) &&
    (preferences.maxAfter === null || offer.soloAfterDistance <= preferences.maxAfter + 1e-6) &&
    (preferences.minimumShare === null || offer.sharedPercent >= preferences.minimumShare) &&
    offer.members.every(
      (member) =>
        (preferences.identity === 'any' ||
          member.verified === (preferences.identity === 'verified')) &&
        (preferences.minAge === null || member.age >= preferences.minAge) &&
        (preferences.maxAge === null || member.age <= preferences.maxAge) &&
        (preferences.gender === 'any' || member.gender === preferences.gender),
    )
  );
}
export interface CompanionOffer {
  id: string;
  name: string;
  kind: 'person' | 'group';
  initials: string;
  age?: number;
  points?: number;
  completed?: number;
  departureOffset: number;
  sharedPercent: number;
  soloBeforeDistance: number;
  sharedDistance: number;
  soloAfterDistance: number;
  meetingDuration: number;
  totalDistance: number;
  totalDuration: number;
  accessDistance: number;
  members: { id: string; age: number; gender: CompanionGender; verified: boolean }[];
  geometry: ReturnType<typeof splitCompanionRoute>;
}

export function splitCompanionRoute(route: WalkingRoute, meeting: number, separation: number) {
  if (!(meeting > 0 && separation > meeting && separation < 1) || route.coordinates.length < 2)
    throw new Error('Portions du trajet invalides.');
  const lengths = [0];
  for (let i = 1; i < route.coordinates.length; i++) {
    const [lng, lat] = route.coordinates[i - 1];
    const [endLng, endLat] = route.coordinates[i];
    lengths.push(lengths[i - 1] + distanceBetween({ lng, lat }, { lng: endLng, lat: endLat }));
  }
  const total = lengths[lengths.length - 1];
  if (!Number.isFinite(total) || total <= 0)
    throw new Error('Le trajet est trop court pour proposer une portion partagée.');
  const at = (distance: number): [number, number] => {
    for (let i = 1; i < lengths.length; i++) {
      if (lengths[i] >= distance && lengths[i] > lengths[i - 1]) {
        const ratio = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
        const [ax, ay] = route.coordinates[i - 1];
        const [bx, by] = route.coordinates[i];
        return [ax + (bx - ax) * ratio, ay + (by - ay) * ratio];
      }
    }
    return [...route.coordinates[route.coordinates.length - 1]];
  };
  const section = (from: number, to: number): [number, number][] => [
    at(from),
    ...route.coordinates
      .filter((_, index) => lengths[index] > from && lengths[index] < to)
      .map(([lng, lat]): [number, number] => [lng, lat]),
    at(to),
  ];
  return {
    soloBefore: section(0, total * meeting),
    shared: section(total * meeting, total * separation),
    soloAfter: section(total * separation, total),
  };
}

// Valeurs de départ des profils fictifs pour les tests purs. L’application fournit
// toujours les profils publics courants de l’API (âge, nom, compteurs et blocages).
const DEMO_GENDERS: Record<string, CompanionGender> = {
  camille: 'woman',
  alice: 'woman',
  noah: 'man',
  lou: 'nonbinary',
};
const DEMO_PROFILES: Profile[] = [
  { id: 'alice', name: 'Alice', age: 24 },
  { id: 'noah', name: 'Noah', age: 25 },
  { id: 'lou', name: 'Lou', age: 22 },
].map((profile) => ({ ...profile, avatar: '', verified: false, points: 0, completed: 0 }));

// Profils fictifs pour la démonstration. Les points sont simulés sur le vrai tracé, pas issus d’un matching.
export function createDemoOffers(
  route: WalkingRoute,
  start?: WalkingCoordinate,
  destination?: WalkingCoordinate,
  availableProfiles: Profile[] = DEMO_PROFILES,
): CompanionOffer[] {
  const first = route.coordinates[0];
  const last = route.coordinates[route.coordinates.length - 1];
  const before = start ? distanceBetween(start, { lng: first[0], lat: first[1] }) : 0;
  const after = destination ? distanceBetween(destination, { lng: last[0], lat: last[1] }) : 0;
  const accessDistance = before + after;
  const totalDistance = route.distance + accessDistance;
  const secondsPerMeter = route.distance > 0 ? route.duration / route.distance : 1;
  const member = (profile: Profile) => ({
    id: profile.id,
    age: profile.age,
    verified: profile.verified,
    gender: DEMO_GENDERS[profile.id] ?? 'nonbinary',
  });
  const alice = availableProfiles.find((profile) => profile.id === 'alice');
  const profiles = [
    ...(alice
      ? [
          {
            id: alice.id,
            name: alice.name,
            kind: 'person' as const,
            initials: alice.name.slice(0, 1),
            age: alice.age,
            points: alice.points,
            completed: alice.completed,
            members: [member(alice)],
            departureOffset: 5,
            meeting: 0.05,
            separation: 0.95,
          },
        ]
      : []),
    ...(availableProfiles.length > 1
      ? [
          {
            id: 'group',
            name: `Groupe de ${availableProfiles.length} personnes`,
            kind: 'group' as const,
            initials: String(availableProfiles.length),
            members: availableProfiles.map(member),
            departureOffset: 0,
            meeting: 0.08,
            separation: 0.88,
          },
        ]
      : []),
  ];
  return profiles.map((profile) => ({
    ...profile,
    geometry: splitCompanionRoute(route, profile.meeting, profile.separation),
    sharedPercent: Math.round(
      ((route.distance * (profile.separation - profile.meeting)) / totalDistance) * 100,
    ),
    soloBeforeDistance: route.distance * profile.meeting + before,
    sharedDistance: route.distance * (profile.separation - profile.meeting),
    soloAfterDistance: route.distance * (1 - profile.separation) + after,
    meetingDuration: route.duration * profile.meeting + before * secondsPerMeter,
    totalDistance,
    totalDuration: route.duration + accessDistance * secondsPerMeter,
    accessDistance,
  }));
}

export function validateDeparture(when: 'now' | 'later', local: string, now = Date.now()): number {
  if (when === 'now') return now;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(local)) throw new Error('Choisissez une heure de départ.');
  const [hours, minutes] = local.split(':').map(Number);
  const date = new Date(now);
  date.setHours(hours, minutes, 0, 0);
  const value = date.getTime();
  if (value <= now) throw new Error('Choisissez une heure à venir aujourd’hui, ou Maintenant.');
  return value;
}

export function formatDistance(meters: number): string {
  return meters >= 1000
    ? `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
    : `${Math.round(meters)} m`;
}
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60 ? (minutes % 60) + ' min' : ''}`.trim();
}
