import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { BackButtonComponent } from '../../../../shared/components/navigation/back-button/back-button.component';
import {
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { RoutePlacePickerComponent } from '../../../routes/components/route-place-picker/route-place-picker.component';
import type { MapLocation } from '../../../../shared/maps/map.types';
import { MapComponent } from '../../../../shared/components/maps/map/map.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { JourneySessionService } from '../../data/journey-session.service';
import { NavigationGuidanceService } from '../../data/navigation-guidance.service';
import {
  guidanceAt,
  navigationLeg,
  PARTICIPANT_LABELS,
  sliceTravelled,
} from '../../data/navigation-engine';
import {
  requestWalkingRoute,
  routeProgress,
  WalkingPosition,
} from '../../../routes/data/walking-route';
import { formatDistance, formatDuration } from '../../../routes/data/companion-routes';
import type { MapReport, Path } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-route-navigation',
  standalone: true,
  imports: [
    BackButtonComponent,
    VerifiedIdentityBadgeComponent,
    RouterLink,
    FormsModule,
    MapComponent,
    IconComponent,
    RoutePlacePickerComponent,
    NgTemplateOutlet,
  ],
  providers: [JourneySessionService, NavigationGuidanceService],
  templateUrl: './route-navigation.page.html',
  styleUrl: './route-navigation.page.scss',
})
export class RouteNavigationPage implements OnDestroy {
  readonly session = inject(JourneySessionService);
  readonly guidance = inject(NavigationGuidanceService);
  private readonly router = inject(Router);
  readonly map = viewChild(MapComponent);
  readonly position = signal<WalkingPosition | null>(null);
  readonly reports = signal<MapReport[]>([]);
  readonly finalDestination = signal<MapLocation | null>(null);
  private readonly foreground = signal(true);
  private resumeGps = false;
  readonly gpsMessage = signal(
    'Active le GPS pour actualiser ta progression. Ton arrivée reste à confirmer manuellement.',
  );
  readonly gpsActive = signal(false);
  readonly safety = signal(false);
  readonly recalculating = signal(false);
  readonly alternate = signal<Path | null>(null);
  readonly fraction = signal(0);
  readonly offRoute = signal(false);
  readonly nearby = signal(false);
  readonly stage = computed(() => this.session.self()?.stage ?? 'preparing');
  readonly active = computed(() => {
    const journey = this.session.journey();
    return journey ? (this.alternate() ?? navigationLeg(journey, this.stage())) : null;
  });
  readonly geometry = computed(() => {
    const j = this.session.journey();
    return j
      ? {
          soloBefore: j.myBefore?.coordinates ?? [],
          shared: j.shared.coordinates,
          soloAfter: j.myAfter?.coordinates ?? [],
        }
      : null;
  });
  readonly travelled = computed(() =>
    this.active() ? sliceTravelled(this.active()!.coordinates, this.fraction()) : [],
  );
  readonly remainingDistance = computed(
    () => (this.active()?.distance ?? 0) * (1 - this.fraction()),
  );
  readonly remainingDuration = computed(
    () => (this.active()?.duration ?? 0) * (1 - this.fraction()),
  );
  readonly interrupted = computed(() =>
    ['cancelled', 'declined', 'expired'].includes(this.session.journey()?.status ?? ''),
  );
  readonly arrivedCount = computed(
    () => this.session.journey()?.participants.filter((p) => p.arrived).length ?? 0,
  );
  readonly labels = PARTICIPANT_LABELS;
  readonly formatDistance = formatDistance;
  readonly formatDuration = formatDuration;
  readonly titles: Record<string, string> = {
    preparing: 'Prêt à vous retrouver ?',
    to_meeting: 'Vers votre rencontre',
    waiting: 'Vous avez rendez-vous ici',
    shared: 'Vous marchez ensemble',
    separated: 'La suite t’appartient',
    solo: 'Derniers pas vers chez toi',
    arrived: 'Tu es bien arrivé !',
    left: 'Accompagnement interrompu',
  };
  readonly step = computed(() =>
    ['preparing', 'to_meeting', 'waiting'].includes(this.stage())
      ? 1
      : this.stage() === 'shared'
        ? 2
        : 3,
  );
  private watch: number | null = null;
  private stageKey = '';
  private lastEta = 0;
  private controller?: AbortController;
  private wasWatching = false;
  private destroyed = false;
  private readonly visibility = () => {
    if (!this.foreground()) return;
    if (document.hidden) {
      this.wasWatching = this.gpsActive();
      this.stopGps();
      this.guidance.pause();
      this.gpsMessage.set(
        'Navigation GPS en pause en arrière-plan. Rouvre cette page pour reprendre.',
      );
    } else {
      void this.session.refresh();
      if (this.wasWatching) this.startGps();
    }
  };
  constructor() {
    void this.session.open(inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '');
    document.addEventListener('visibilitychange', this.visibility);
    effect(() => {
      this.session.api.changes();
      if (this.foreground() && this.session.api.me()) void this.loadReports();
    });
    effect(() => {
      const journey = this.session.journey();
      const stage = this.stage();
      if (!journey) {
        untracked(() => {
          this.alternate.set(null);
          this.position.set(null);
          this.finalDestination.set(null);
          this.stopGps();
          this.map()?.clearPosition();
          this.stageKey = '';
        });
        return;
      }
      if (!this.foreground()) return;
      if (stage === 'arrived') {
        void this.router.navigate(['/navigation', journey.id, 'completed'], { replaceUrl: true });
        return;
      }
      const key = `${this.session.api.me()?.id}:${journey.id}:${stage}:${journey.meeting.lng}:${journey.meeting.lat}`;
      untracked(() => {
        if (key === this.stageKey) return;
        this.stageKey = key;
        this.controller?.abort();
        this.alternate.set(null);
        this.fraction.set(0);
        this.nearby.set(false);
        this.offRoute.set(false);
        this.guidance.publish({
          id: key,
          text: this.titles[stage] ?? 'Trajet actualisé',
          symbol: 'group',
          distance: 0,
        });
        if (['to_meeting', 'shared', 'solo'].includes(stage)) {
          if (this.gpsActive()) this.updateProgress();
        } else this.stopGps();
      });
    });
    effect(() => {
      if (!this.foreground()) return;
      for (const peer of this.session.peers()) {
        if (peer.stage === 'waiting')
          this.guidance.publish(
            {
              id: `peer:${peer.profile.id}:arrival`,
              text: `${peer.profile.name} est au point de rencontre.`,
              symbol: 'group',
              distance: 0,
            },
            true,
          );
        if (peer.confirmed)
          this.guidance.publish(
            {
              id: `peer:${peer.profile.id}:confirmed`,
              text: `${peer.profile.name} a confirmé la présence du groupe.`,
              symbol: 'check',
              distance: 0,
            },
            true,
          );
        if (peer.stage === 'left')
          this.guidance.publish(
            {
              id: `peer:${peer.profile.id}:left`,
              text: `${peer.profile.name} a quitté l’accompagnement.`,
              symbol: 'warning',
              distance: 0,
            },
            true,
          );
      }
    });
    effect(() => {
      const active = this.active();
      const fraction = this.fraction();
      const stage = this.stage();
      if (active && this.foreground()) this.guidance.publish(guidanceAt(active, fraction, stage));
    });
  }
  private async loadReports(): Promise<void> {
    try {
      this.reports.set(await this.session.api.get<MapReport[]>('/reports/map'));
    } catch {
      /* Reporting remains available while the map data is offline. */
    }
  }
  async action(action: string): Promise<void> {
    if (action === 'start_meeting' && !this.session.journey()?.myBefore) {
      await this.startMeetingFromGps();
      return;
    }
    if ((await this.session.act(action)) && this.foreground()) {
      if (['start_meeting', 'start_shared', 'start_solo'].includes(action)) this.startGps();
    }
  }
  async startMeetingFromGps(): Promise<void> {
    const journey = this.session.journey();
    if (!journey || this.recalculating()) return;
    if (!window.isSecureContext || !navigator.geolocation) {
      this.gpsMessage.set(
        'Le GPS exige HTTPS. Tu peux confirmer manuellement une fois au rendez-vous.',
      );
      return;
    }
    this.recalculating.set(true);
    this.controller?.abort();
    this.controller = new AbortController();
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 12000,
        }),
      );
      if (position.coords.accuracy > 100)
        throw new Error(
          'Position trop imprécise pour calculer le trajet. Réessaie dehors ou utilise la confirmation manuelle.',
        );
      const point = {
        lng: position.coords.longitude,
        lat: position.coords.latitude,
        accuracy: position.coords.accuracy,
      };
      this.position.set(point);
      const before = await requestWalkingRoute(point, journey.meeting, this.controller.signal);
      if ((await this.session.act('start_meeting', { before })) && this.foreground())
        this.startGps();
    } catch (error) {
      this.gpsMessage.set(
        error instanceof Error
          ? error.message
          : 'GPS refusé ou indisponible. Autorise la localisation ou utilise la confirmation manuelle sur place.',
      );
    } finally {
      this.recalculating.set(false);
    }
  }
  async manualMeeting(): Promise<void> {
    if (await this.session.act('start_meeting')) await this.session.act('arrive_meeting');
  }
  async startPrivateFinal(): Promise<void> {
    const journey = this.session.journey();
    const destination = this.finalDestination();
    if (!journey || !destination || this.recalculating()) return;
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.recalculating.set(true);
    this.session.error.set('');
    try {
      let start = journey.separation;
      if (this.stage() !== 'separated') {
        if (!window.isSecureContext || !navigator.geolocation)
          throw new Error(
            'Active la localisation dans un navigateur HTTPS pour calculer depuis ta position. Tu as déjà quitté le groupe et peux confirmer ton arrivée manuellement une fois sur place.',
          );
        const fix = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            maximumAge: 5000,
            timeout: 12000,
          }),
        );
        if (controller.signal.aborted || !this.foreground()) return;
        if (!Number.isFinite(fix.coords.accuracy) || fix.coords.accuracy > 100)
          throw new Error(
            'Position trop imprécise pour recalculer. Réessaie dehors ; ton départ du groupe est déjà enregistré.',
          );
        start = { lng: fix.coords.longitude, lat: fix.coords.latitude };
        this.position.set({ ...start, accuracy: fix.coords.accuracy });
      }
      const after = await requestWalkingRoute(start, destination, controller.signal);
      if (!this.foreground() || controller.signal.aborted) return;
      if ((await this.session.act('start_solo', { after })) && this.foreground()) this.startGps();
    } catch (error) {
      if (!controller.signal.aborted)
        this.session.error.set(
          error instanceof Error
            ? error.message
            : 'Position refusée ou indisponible. Autorise le GPS pour calculer depuis ta position. Tu as déjà quitté le groupe.',
        );
    } finally {
      if (this.controller === controller) this.recalculating.set(false);
    }
  }
  ionViewWillLeave(): void {
    this.resumeGps = this.gpsActive();
    this.foreground.set(false);
    this.stopGps();
    this.guidance.pause();
    this.session.setActive(false);
    this.controller?.abort();
    this.recalculating.set(false);
    this.safety.set(false);
  }
  ionViewDidEnter(): void {
    this.foreground.set(true);
    this.session.setActive(true);
    if (this.resumeGps) {
      this.resumeGps = false;
      this.startGps();
    }
  }
  async alone(): Promise<void> {
    if (!this.interrupted() && !['left', 'separated'].includes(this.stage())) {
      if (!(await this.session.act('leave'))) return;
    }
    if ((await this.session.act('start_solo')) && this.foreground()) {
      this.startGps();
      if (this.position()) await this.recalculate();
    }
  }
  startGps(): void {
    if (!this.foreground() || document.hidden) return;
    if (this.watch !== null) {
      this.recenter();
      return;
    }
    if (!window.isSecureContext || !navigator.geolocation) {
      this.gpsMessage.set(
        'GPS indisponible : ouvre cette page en HTTPS ou confirme manuellement tes étapes.',
      );
      return;
    }
    this.gpsActive.set(true);
    this.gpsMessage.set('Recherche d’une position précise…');
    this.map()?.followUser();
    this.watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (this.destroyed || !this.foreground() || document.hidden) return;
        this.position.set({
          lng: coords.longitude,
          lat: coords.latitude,
          accuracy: coords.accuracy,
        });
        this.gpsMessage.set(
          coords.accuracy > 50
            ? `Position imprécise (±${Math.round(coords.accuracy)} m). Vérifie ta position avant de confirmer.`
            : `GPS actif · précision ±${Math.round(coords.accuracy)} m`,
        );
        this.map()?.trackPosition({ ...this.position()!, label: 'Ma position actuelle' });
        if (coords.accuracy <= 100) this.updateProgress();
      },
      (error) => {
        this.stopGps();
        this.gpsMessage.set(
          error.code === 1
            ? 'Permission GPS refusée. Tu peux confirmer les étapes manuellement, ou autoriser la localisation dans ton navigateur.'
            : 'Position indisponible. Réessaie ou confirme ton arrivée manuellement.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
  }
  stopGps(): void {
    if (this.watch !== null) navigator.geolocation.clearWatch(this.watch);
    this.watch = null;
    this.gpsActive.set(false);
  }
  recenter(): void {
    this.map()?.followUser();
    const point = this.position();
    if (point) this.map()?.trackPosition({ ...point, label: 'Ma position actuelle' });
    else this.startGps();
  }
  private updateProgress(): void {
    const path = this.active();
    const point = this.position();
    if (!path || !point) return;
    const progress = routeProgress(path, point);
    this.offRoute.set(progress.offRoute);
    this.nearby.set(progress.arrived);
    this.fraction.set(
      path.distance ? Math.max(0, Math.min(1, 1 - progress.remainingDistance / path.distance)) : 1,
    );
    if (
      this.stage() === 'to_meeting' &&
      Date.now() - this.lastEta > 60000 &&
      !this.session.busy()
    ) {
      this.lastEta = Date.now();
      void this.session.act('delay', { etaSeconds: Math.ceil(progress.remainingDuration) });
    }
  }
  async recalculate(): Promise<void> {
    const position = this.position();
    const path = this.active();
    if (!position || !path || this.recalculating()) return;
    this.controller?.abort();
    this.controller = new AbortController();
    this.recalculating.set(true);
    try {
      const route = await requestWalkingRoute(position, path.destination, this.controller.signal);
      if (!this.destroyed) {
        this.alternate.set(route);
        this.fraction.set(0);
        this.offRoute.set(false);
        this.gpsMessage.set('Itinéraire recalculé vers la destination de cette étape.');
      }
    } catch (error) {
      if (!this.controller.signal.aborted)
        this.gpsMessage.set(
          error instanceof Error
            ? error.message
            : 'Recalcul indisponible. Le tracé précédent reste visible.',
        );
    } finally {
      this.recalculating.set(false);
    }
  }
  async proposeMeeting(): Promise<void> {
    const position = this.position();
    if (!position) {
      this.gpsMessage.set(
        'Active le GPS pour proposer ta position actuelle comme point de rencontre.',
      );
      return;
    }
    if (position.accuracy > 50) {
      this.gpsMessage.set('Position trop imprécise pour proposer un rendez-vous.');
      return;
    }
    await this.session.act('propose_meeting', { point: { lng: position.lng, lat: position.lat } });
  }
  sosQuery(): Record<string, string> {
    return { returnTo: `/navigation/${this.session.journey()?.id}` };
  }
  reportQuery(): Record<string, string | number> {
    const point = this.position();
    return {
      returnTo: `/navigation/${this.session.journey()?.id}`,
      ...(point ? { lng: point.lng, lat: point.lat } : {}),
    };
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopGps();
    this.controller?.abort();
    document.removeEventListener('visibilitychange', this.visibility);
  }
}
