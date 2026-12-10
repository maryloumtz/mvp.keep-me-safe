import {
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NavigationGuidanceService } from '../../../navigation/data/navigation-guidance.service';
import { guidanceAt } from '../../../navigation/data/navigation-engine';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { RouterLink } from '@angular/router';
import { MapLocation } from '../../../../shared/maps/map.types';
import {
  WalkingPosition,
  WalkingRoute,
  requestWalkingRoute,
  routeProgress,
} from '../../data/walking-route';

type JourneyState = 'destination' | 'calculating' | 'preview' | 'active' | 'paused' | 'arrived';

function locationError(code: number): string {
  return code === 1
    ? 'Accès à la position refusé. Autorisez la localisation dans les réglages de votre navigateur.'
    : 'Position introuvable. Vérifiez le GPS et réessayez.';
}

function positionFrom(result: GeolocationPosition): WalkingPosition {
  const { longitude: lng, latitude: lat, accuracy } = result.coords;
  if (
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180 ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(accuracy) ||
    accuracy < 0
  ) {
    throw new Error('Position GPS invalide. Réessayez.');
  }
  return { lng, lat, accuracy };
}

function currentPosition(signal: AbortSignal): Promise<WalkingPosition> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => reject(new DOMException('Annulé', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    navigator.geolocation.getCurrentPosition(
      (result) => {
        signal.removeEventListener('abort', abort);
        if (signal.aborted) return;
        try {
          resolve(positionFrom(result));
        } catch (error) {
          reject(error);
        }
      },
      (error) => {
        signal.removeEventListener('abort', abort);
        reject(new Error(locationError(error.code)));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 },
    );
  });
}

@Component({
  selector: 'app-walking-journey',
  standalone: true,
  imports: [IconComponent, RouterLink],
  templateUrl: './walking-journey.component.html',
  styleUrl: './walking-journey.component.scss',
  providers: [NavigationGuidanceService],
})
export class WalkingJourneyComponent implements OnDestroy {
  readonly destination = input.required<MapLocation>();
  readonly routeChanged = output<WalkingRoute | null>();
  readonly positionChanged = output<WalkingPosition>();
  readonly followRequested = output<void>();
  readonly navigationChanged = output<boolean>();
  readonly navigationMode = signal(false);
  readonly closed = output<void>();
  readonly state = signal<JourneyState>('destination');
  readonly route = signal<WalkingRoute | null>(null);
  readonly position = signal<WalkingPosition | null>(null);
  readonly error = signal('');
  readonly waitingForFix = signal(false);
  readonly progress = computed(() => {
    const route = this.route();
    const position = this.position();
    return route && position ? routeProgress(route, position) : null;
  });
  readonly distanceLabel = computed(() => {
    const distance =
      this.state() === 'active' || this.state() === 'paused'
        ? (this.progress()?.remainingDistance ?? this.route()?.distance ?? 0)
        : (this.route()?.distance ?? 0);
    return distance >= 1000
      ? `${(distance / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
      : `${Math.round(distance)} m`;
  });
  readonly durationLabel = computed(() => {
    const seconds =
      this.state() === 'active' || this.state() === 'paused'
        ? (this.progress()?.remainingDuration ?? this.route()?.duration ?? 0)
        : (this.route()?.duration ?? 0);
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    return minutes < 60
      ? `${minutes} min`
      : `${Math.floor(minutes / 60)} h ${minutes % 60 ? (minutes % 60) + ' min' : ''}`.trim();
  });
  /** Guidage visuel (bandeau du haut) et vocal, calculé depuis la position sur le tracé. */
  readonly guidance = inject(NavigationGuidanceService);
  readonly showGuidance = computed(
    () => !!this.route() && (this.state() === 'active' || this.state() === 'paused'),
  );
  private routeVersion = 0;
  private readonly guide = effect(() => {
    const route = this.route();
    if (!route || this.state() !== 'active') return;
    const remaining = this.progress()?.remainingDistance ?? route.distance;
    const fraction = route.distance ? Math.min(1, Math.max(0, 1 - remaining / route.distance)) : 0;
    const leg = `solo-${this.routeVersion}`;
    untracked(() => this.guidance.publish(guidanceAt(route, fraction, leg)));
  });
  private request?: AbortController;
  private watchId?: number;
  private watchGeneration = 0;
  private destroyed = false;

  async calculate(): Promise<void> {
    if (this.state() === 'calculating') return;
    this.request?.abort();
    this.stopWatch();
    this.error.set('');
    this.route.set(null);
    this.position.set(null);
    this.routeChanged.emit(null);
    if (!window.isSecureContext || !navigator.geolocation) {
      this.state.set('destination');
      this.error.set(
        'Ouvrez l’application en HTTPS et autorisez la localisation pour calculer un trajet.',
      );
      return;
    }
    const controller = new AbortController();
    this.request = controller;
    this.state.set('calculating');
    try {
      const start = await currentPosition(controller.signal);
      if (controller.signal.aborted || this.destroyed) return;
      if (start.accuracy > 100)
        throw new Error(
          'Position trop imprécise pour le départ. Activez la position exacte et réessayez.',
        );
      this.positionChanged.emit(start);
      const route = await requestWalkingRoute(start, this.destination(), controller.signal);
      if (controller.signal.aborted || this.destroyed) return;
      this.routeVersion++;
      this.route.set(route);
      this.routeChanged.emit(route);
      this.state.set('preview');
    } catch (error) {
      if (controller.signal.aborted || this.destroyed) return;
      this.state.set('destination');
      this.error.set(
        error instanceof Error && !['TypeError', 'TimeoutError', 'AbortError'].includes(error.name)
          ? error.message
          : 'Calcul indisponible. Vérifiez votre connexion et réessayez.',
      );
    }
  }

  start(): void {
    if (!this.route() || !['preview', 'paused'].includes(this.state())) return;
    this.stopWatch();
    this.navigationMode.set(true);
    this.navigationChanged.emit(true);
    this.error.set('');
    this.waitingForFix.set(true);
    this.state.set('active');
    this.followRequested.emit();
    const generation = this.watchGeneration;
    this.watchId = navigator.geolocation.watchPosition(
      (result) => {
        if (this.destroyed || generation !== this.watchGeneration || this.state() !== 'active')
          return;
        try {
          const position = positionFrom(result);
          this.waitingForFix.set(false);
          this.error.set('');
          this.position.set(position);
          this.positionChanged.emit(position);
          if (this.progress()?.arrived) {
            this.stopWatch();
            this.state.set('arrived');
          }
        } catch {
          this.error.set('Position GPS invalide. En attente d’une nouvelle position…');
        }
      },
      (error) => {
        if (this.destroyed || generation !== this.watchGeneration) return;
        this.error.set(locationError(error.code));
        this.waitingForFix.set(true);
        if (error.code === 1) {
          this.stopWatch();
          this.state.set('paused');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 },
    );
  }

  recenter(): void {
    this.followRequested.emit();
    const position = this.position();
    if (position) this.positionChanged.emit(position);
  }
  pause(): void {
    if (this.state() === 'active') {
      this.stopWatch();
      this.state.set('paused');
    }
  }

  @HostListener('document:visibilitychange')
  visibilityChanged(): void {
    if (document.visibilityState === 'hidden' && this.state() === 'active') {
      this.stopWatch();
      this.state.set('paused');
      this.error.set('Suivi en pause pendant que l’application est en arrière-plan.');
    }
  }

  close(): void {
    this.guidance.pause();
    this.request?.abort();
    this.stopWatch();
    this.navigationMode.set(false);
    this.navigationChanged.emit(false);
    this.routeChanged.emit(null);
    this.closed.emit();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.request?.abort();
    this.stopWatch();
  }

  private stopWatch(): void {
    this.watchGeneration++;
    if (this.watchId !== undefined) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = undefined;
    this.waitingForFix.set(false);
  }
}
