import { Injectable, effect, inject, signal } from '@angular/core';
import { MapLocation } from '../../../shared/maps/map.types';
import {
  CompanionPreferences,
  EMPTY_PREFERENCES,
  validatePreferences,
  CompanionOffer,
  createDemoOffers,
  validateDeparture,
} from './companion-routes';
import { WalkingRoute, requestWalkingRoute } from './walking-route';
import { environment } from '../../../../environments/environment';

import { MvpApiService } from '../../../core/mvp/mvp-api.service';
import type { Profile } from '../../../core/mvp/mvp.models';

export interface CompanionSearchDraft {
  start: MapLocation | null;
  destination: MapLocation | null;
  when: 'now' | 'later';
  departureLocal: string;
}
export interface CompanionSearchResult {
  start: MapLocation;
  destination: MapLocation;
  departure: number;
  when: 'now' | 'later';
  route: WalkingRoute;
  offers: CompanionOffer[];
}

function locate(signal: AbortSignal): Promise<MapLocation> {
  if (!window.isSecureContext || !navigator.geolocation)
    return Promise.reject(
      new Error(
        'Ouvrez l’application en HTTPS pour utiliser votre position, ou choisissez une adresse de départ.',
      ),
    );
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => reject(new DOMException('Annulé', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        signal.removeEventListener('abort', abort);
        if (signal.aborted) return;
        if (!Number.isFinite(coords.accuracy) || coords.accuracy > 100) {
          reject(
            new Error(
              'Position trop imprécise. Activez la position exacte ou choisissez une adresse de départ.',
            ),
          );
          return;
        }
        resolve({ lng: coords.longitude, lat: coords.latitude, label: 'Ma position actuelle' });
      },
      (error) => {
        signal.removeEventListener('abort', abort);
        reject(
          new Error(
            error.code === 1
              ? 'Accès à la position refusé. Autorisez la localisation ou choisissez une adresse de départ.'
              : 'Position introuvable. Réessayez ou choisissez une adresse de départ.',
          ),
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 },
    );
  });
}

@Injectable({ providedIn: 'root' })
export class CompanionJourneyStore {
  private readonly api = inject(MvpApiService);
  constructor() {
    let previous: string | null | undefined;
    effect(() => {
      const current = this.api.me()?.id ?? null;
      if (previous !== undefined && current !== previous) {
        this.session.set(null);
        this.selectedId.set(null);
        this.draft.set({ start: null, destination: null, when: 'now', departureLocal: '' });
        this.preferences.set({ ...EMPTY_PREFERENCES });
      }
      previous = current;
    });
  }
  private async profiles(signal: AbortSignal): Promise<Profile[]> {
    const me = await this.api.ensureSession();
    const profiles = await this.api.get<Profile[]>('/profiles');
    signal.throwIfAborted();
    if (this.api.me()?.id !== me.id) throw new Error('Le profil a changé. Relancez la recherche.');
    return profiles.filter((profile) => profile.id !== me.id);
  }
  readonly draft = signal<CompanionSearchDraft>({
    start: null,
    destination: null,
    when: 'now',
    departureLocal: '',
  });
  readonly preferences = signal<CompanionPreferences>({ ...EMPTY_PREFERENCES });
  patchPreferences(change: Partial<CompanionPreferences>): void {
    this.preferences.update((preferences) => ({ ...preferences, ...change }));
  }
  readonly session = signal<CompanionSearchResult | null>(null);
  readonly selectedId = signal<string | null>(null);
  patch(change: Partial<CompanionSearchDraft>): void {
    this.draft.update((draft) => ({ ...draft, ...change }));
  }
  async search(draft: CompanionSearchDraft, signal: AbortSignal): Promise<CompanionSearchResult> {
    if (!environment.demoMode)
      throw new Error('La recherche de trajets partagés est indisponible dans cet environnement.');
    validatePreferences(this.preferences());
    if (!draft.destination) throw new Error('Choisissez votre point d’arrivée.');
    validateDeparture(draft.when, draft.departureLocal);
    const start = draft.start ?? (await locate(signal));
    signal.throwIfAborted();
    const route = await requestWalkingRoute(start, draft.destination, signal);
    const departure = validateDeparture(draft.when, draft.departureLocal);
    signal.throwIfAborted();
    return {
      start,
      destination: { ...draft.destination },
      departure,
      when: draft.when,
      route,
      offers: createDemoOffers(route, start, draft.destination, await this.profiles(signal)),
    };
  }
}
