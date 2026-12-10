import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { BackButtonComponent } from '../../../../shared/components/navigation/back-button/back-button.component';
import { BrandMascotComponent } from '../../../../shared/components/branding/brand-mascot/brand-mascot.component';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CompanionJourneyStore } from '../../data/companion-journey.store';
import { formatDistance, formatDuration } from '../../data/companion-routes';
import { RouteMapComponent } from '../../../../shared/components/maps/route-map/route-map.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import type { Journey, Path, Profile } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-route-details',
  standalone: true,
  imports: [
    VerifiedIdentityBadgeComponent,
    BackButtonComponent,
    BrandMascotComponent,
    RouterLink,
    RouteMapComponent,
    IconComponent,
  ],
  templateUrl: './route-details.page.html',
  styleUrl: './route-details.page.scss',
})
export class RouteDetailsPage {
  readonly api = inject(MvpApiService);
  private readonly router = inject(Router);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly profiles = signal<Profile[]>([]);
  private readonly requestId = crypto.randomUUID();
  constructor() {
    void this.loadProfiles();
  }
  private async loadProfiles(): Promise<void> {
    try {
      await this.api.ensureSession();
      this.profiles.set(await this.api.get<Profile[]>('/profiles'));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Profils indisponibles.');
    }
  }
  readonly companions = computed(() =>
    this.profiles().filter(
      (p) =>
        p.id !== this.api.me()?.id && !!this.offer()?.members.some((member) => member.id === p.id),
    ),
  );
  readonly store = inject(CompanionJourneyStore);
  readonly params = toSignal(inject(ActivatedRoute).paramMap);
  readonly offer = computed(() =>
    this.store.session()?.offers.find((offer) => offer.id === this.params()?.get('id')),
  );
  readonly formatDistance = formatDistance;
  readonly formatDuration = formatDuration;
  readonly selected = computed(
    () => !!this.offer() && this.store.selectedId() === this.offer()?.id,
  );
  async choose(): Promise<void> {
    const offer = this.offer();
    const search = this.store.session();
    if (!offer || !search || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.ensureSession();
      if (!this.profiles().length) await this.loadProfiles();
      const secondsPerMeter = offer.totalDistance ? offer.totalDuration / offer.totalDistance : 1;
      const path = (coordinates: [number, number][], distance: number): Path | null => {
        if (distance < 1 || coordinates.length < 2) return null;
        const last = coordinates[coordinates.length - 1];
        return {
          coordinates,
          distance,
          duration: distance * secondsPerMeter,
          destination: { lng: last[0], lat: last[1] },
        };
      };
      const after = path(offer.geometry.soloAfter, offer.soloAfterDistance);
      if (after) after.destination = { lng: search.destination.lng, lat: search.destination.lat };
      const journey = await this.api.post<Journey>('/journeys', {
        participantIds: this.companions().map((p) => p.id),
        before: path(offer.geometry.soloBefore, offer.soloBeforeDistance),
        shared: path(offer.geometry.shared, offer.sharedDistance),
        after,
        departureAt: new Date(search.departure + offer.departureOffset * 60000).toISOString(),
        requestId: this.requestId,
      });
      this.store.selectedId.set(offer.id);
      await this.router.navigate(['/routes/confirmation', journey.id]);
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'La demande n’a pas pu être envoyée.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
