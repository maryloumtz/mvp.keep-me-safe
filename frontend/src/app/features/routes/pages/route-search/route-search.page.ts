import { BrandLandscapeComponent } from '../../../../shared/components/branding/brand-landscape/brand-landscape.component';
import { Component, OnDestroy, inject, signal, viewChild, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RoutePlacePickerComponent } from '../../components/route-place-picker/route-place-picker.component';
import { RouteHeaderComponent } from '../../components/route-header/route-header.component';
import { RoutePreferencesComponent } from '../../components/route-preferences/route-preferences.component';
import { CompanionJourneyStore } from '../../data/companion-journey.store';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import { EMPTY_PREFERENCES, validatePreferences } from '../../data/companion-routes';
@Component({
  selector: 'app-route-search',
  standalone: true,
  imports: [
    BrandLandscapeComponent,
    FormsModule,
    RoutePlacePickerComponent,
    RouteHeaderComponent,
    RoutePreferencesComponent,
  ],
  templateUrl: './route-search.page.html',
  styleUrl: './route-search.page.scss',
})
export class RouteSearchPage implements OnDestroy {
  private readonly api = inject(MvpApiService);
  private profileId = '';
  private active = false;
  ionViewWillEnter(): void {
    this.active = true;
    void this.api
      .ensureSession()
      .then((me) => {
        if (!this.active || this.profileId === me.id) return;
        const saved = me.preferences['companionship'];
        const preferences = {
          ...EMPTY_PREFERENCES,
          ...(saved && typeof saved === 'object' ? saved : {}),
        };
        validatePreferences(preferences);
        this.store.preferences.set(preferences);
        this.profileId = me.id;
      })
      .catch((error: unknown) => {
        if (this.active)
          this.error.set(error instanceof Error ? error.message : 'Préférences indisponibles.');
      });
  }
  readonly store = inject(CompanionJourneyStore);
  readonly busy = signal(false);
  readonly error = signal('');
  private readonly router = inject(Router);
  private readonly pickers = viewChildren(RoutePlacePickerComponent);
  private readonly header = viewChild(RouteHeaderComponent);
  private request?: AbortController;
  async submit(): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    this.busy.set(true);
    try {
      const result = await this.store.search({ ...this.store.draft() }, request.signal);
      if (request.signal.aborted) return;
      this.store.session.set(result);
      this.store.selectedId.set(null);
      await this.router.navigate(['/routes/results']);
    } catch (error) {
      if (!request.signal.aborted)
        this.error.set(
          error instanceof Error &&
            !['TypeError', 'TimeoutError', 'AbortError'].includes(error.name)
            ? error.message
            : 'Calcul indisponible. Vérifiez votre connexion et réessayez.',
        );
    } finally {
      if (this.request === request) this.busy.set(false);
    }
  }
  ionViewWillLeave(): void {
    this.active = false;
    this.request?.abort();
    this.busy.set(false);
    this.pickers().forEach((picker) => picker.close());
    this.header()?.close();
  }
  ngOnDestroy(): void {
    this.request?.abort();
  }
}
