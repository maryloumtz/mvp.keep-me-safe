import { BrandMascotComponent } from '../../../../shared/components/branding/brand-mascot/brand-mascot.component';
import { BrandLandscapeComponent } from '../../../../shared/components/branding/brand-landscape/brand-landscape.component';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import {
  EMPTY_PREFERENCES,
  matchesPreferences,
  validatePreferences,
} from '../../data/companion-routes';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CompanionJourneyStore } from '../../data/companion-journey.store';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import { RouteHeaderComponent } from '../../components/route-header/route-header.component';
import { RoutePreferencesComponent } from '../../components/route-preferences/route-preferences.component';
import { RouteResultCardComponent } from '../../components/route-result-card/route-result-card.component';
@Component({
  selector: 'app-route-search-results',
  standalone: true,
  imports: [
    BrandLandscapeComponent,
    BrandMascotComponent,
    FormsModule,
    RouterLink,
    RouteHeaderComponent,
    RoutePreferencesComponent,
    RouteResultCardComponent,
  ],
  templateUrl: './route-search-results.page.html',
  styleUrl: './route-search-results.page.scss',
})
export class RouteSearchResultsPage {
  readonly api = inject(MvpApiService);
  readonly store = inject(CompanionJourneyStore);
  readonly filterDialog = viewChild<ElementRef<HTMLDialogElement>>('filters');
  readonly header = viewChild(RouteHeaderComponent);
  readonly sort = signal<'shared' | 'departure'>('shared');
  readonly emptyPreferences = EMPTY_PREFERENCES;
  readonly preferenceError = computed(() => {
    try {
      validatePreferences(this.store.preferences());
      return '';
    } catch (error) {
      return error instanceof Error ? error.message : 'Préférences invalides.';
    }
  });
  readonly offers = computed(() => {
    if (this.preferenceError()) return [];
    const preferences = this.store.preferences();
    return [...(this.store.session()?.offers ?? [])]
      .filter((offer) => offer.kind === 'group' || offer.id !== this.api.me()?.id)
      .filter((offer) => matchesPreferences(offer, preferences))
      .sort((a, b) =>
        this.sort() === 'shared'
          ? b.sharedPercent - a.sharedPercent
          : a.departureOffset - b.departureOffset,
      );
  });
  readonly departureLabel = computed(() => {
    const session = this.store.session();
    if (!session) return '';
    return session.when === 'now'
      ? 'Départ maintenant'
      : new Date(session.departure).toLocaleString('fr-FR', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
  });
  ionViewWillLeave(): void {
    this.filterDialog()?.nativeElement.close();
    this.header()?.close();
  }
}
