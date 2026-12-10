import { Component, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import {
  REPORT_CATEGORIES,
  safeReturnTo,
  validCoordinate,
} from '../../../account/data/support-helpers';
import { RoutePlacePickerComponent } from '../../../routes/components/route-place-picker/route-place-picker.component';
import { MapLocation } from '../../../../shared/maps/map.types';
import { Report } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-report',
  standalone: true,
  imports: [FormsModule, RouterLink, SupportShellComponent, RoutePlacePickerComponent],
  templateUrl: './report.page.html',
  styleUrl: './report.page.scss',
})
export class ReportPage extends SupportPage {
  readonly categories = REPORT_CATEGORIES;
  readonly location = signal<MapLocation | null>(null);
  readonly recorded = signal<Report | null>(null);
  readonly locating = signal(false);
  readonly picker = viewChild(RoutePlacePickerComponent);
  category = '';
  comment = '';
  confirmed = false;
  returnTo = '/home';
  private requestId = crypto.randomUUID();
  private locationGeneration = 0;
  protected override onIdentityChanged(): void {
    this.locationGeneration++;
    this.locating.set(false);
    this.location.set(null);
    this.recorded.set(null);
    this.category = '';
    this.comment = '';
    this.confirmed = false;
    this.requestId = crypto.randomUUID();
  }
  protected async load(): Promise<() => void> {
    return () => undefined;
  }
  override ionViewWillEnter(): void {
    this.returnTo = safeReturnTo(this.route.snapshot.queryParamMap.get('returnTo'));
    const lat = this.route.snapshot.queryParamMap.get('lat'),
      lng = this.route.snapshot.queryParamMap.get('lng');
    if (lat !== null && lng !== null && validCoordinate({ lat: Number(lat), lng: Number(lng) }))
      this.choose({
        lat: Number(lat),
        lng: Number(lng),
        label: 'Position transmise depuis la carte',
      });
    this.recorded.set(null);
    this.requestId = crypto.randomUUID();
    super.ionViewWillEnter();
  }
  override ionViewWillLeave(): void {
    this.locationGeneration++;
    this.picker()?.close();
    this.locating.set(false);
    super.ionViewWillLeave();
  }
  choose(location: MapLocation | null): void {
    this.locationGeneration++;
    this.locating.set(false);
    this.location.set(location);
    this.confirmed = false;
  }
  locate(): void {
    if (!navigator.geolocation || !window.isSecureContext) {
      this.error.set('Localisation indisponible. Choisis une adresse ou un lieu.');
      return;
    }
    const generation = ++this.locationGeneration;
    this.locating.set(true);
    this.error.set('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!this.active || generation !== this.locationGeneration) return;
        this.locating.set(false);
        if (!Number.isFinite(coords.accuracy) || coords.accuracy > 100) {
          this.error.set('Position trop imprécise. Choisis le lieu du signalement.');
          return;
        }
        this.choose({ lat: coords.latitude, lng: coords.longitude, label: 'Ma position actuelle' });
      },
      () => {
        if (this.active && generation === this.locationGeneration) {
          this.locating.set(false);
          this.error.set(
            'Position indisponible ou permission refusée. Choisis le lieu manuellement.',
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 },
    );
  }
  submit(): Promise<void> {
    return this.perform(async () => {
      const location = this.location();
      if (
        !this.categories.includes(this.category) ||
        !location ||
        !validCoordinate(location) ||
        !this.confirmed
      )
        throw new Error('Choisis une catégorie et confirme le lieu du signalement.');
      const requestId = this.requestId;
      const ownerId = this.api.me()?.id;
      const report = await this.api.post<Report>('/reports', {
        category: this.category,
        comment: this.comment.trim(),
        location: { lat: location.lat, lng: location.lng },
        requestId,
      });
      if (!this.active || requestId !== this.requestId || ownerId !== this.api.me()?.id) return;
      this.recorded.set(report);
      this.comment = '';
      this.category = '';
      this.confirmed = false;
    });
  }
}
