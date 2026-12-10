import { Component, inject, signal, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../data/support-page';
import { SupportShellComponent } from '../../components/support-shell.component';
import { Me } from '../../../../core/mvp/mvp.models';
import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { FavoriteKey, FAVORITES_KEY, readFavorites } from '../../../home/data/favorite-places';
import { RoutePlacePickerComponent } from '../../../routes/components/route-place-picker/route-place-picker.component';
import { RoutePreferencesComponent } from '../../../routes/components/route-preferences/route-preferences.component';
import {
  CompanionPreferences,
  EMPTY_PREFERENCES,
  validatePreferences,
} from '../../../routes/data/companion-routes';
import { CompanionJourneyStore } from '../../../routes/data/companion-journey.store';
import { MapLocation } from '../../../../shared/maps/map.types';
@Component({
  selector: 'app-account',
  standalone: true,
  imports: [
    VerifiedIdentityBadgeComponent,
    FormsModule,
    RouterLink,
    SupportShellComponent,
    RoutePlacePickerComponent,
    RoutePreferencesComponent,
  ],
  templateUrl: './account.page.html',
  styleUrl: './account.page.scss',
})
export class AccountPage extends SupportPage {
  readonly favorites = signal(readFavorites());
  readonly preferences = signal<CompanionPreferences>({ ...EMPTY_PREFERENCES });
  readonly favoriteOptions: { key: FavoriteKey; label: string }[] = [
    { key: 'home', label: 'Maison' },
    { key: 'school', label: 'École' },
    { key: 'work', label: 'Travail' },
  ];
  readonly pickers = viewChildren(RoutePlacePickerComponent);
  readonly journeyStore = inject(CompanionJourneyStore);
  name = '';
  dirty = false;
  private profileId = '';
  protected async load(): Promise<() => void> {
    const me = await this.api.get<Me>('/me');
    return () => {
      this.api.me.set(me);
      this.favorites.set(readFavorites());
      if (!this.dirty || this.profileId !== me.id) {
        this.name = me.name;
        const saved = me.preferences['companionship'];
        this.preferences.set({
          ...EMPTY_PREFERENCES,
          ...(saved && typeof saved === 'object' ? saved : {}),
        });
        this.dirty = false;
        this.profileId = me.id;
      }
    };
  }
  override ionViewWillLeave(): void {
    this.pickers().forEach((picker) => picker.close());
    super.ionViewWillLeave();
  }
  patchPreferences(change: Partial<CompanionPreferences>): void {
    this.dirty = true;
    this.preferences.update((value) => ({ ...value, ...change }));
  }
  save(): Promise<void> {
    return this.perform(async () => {
      const name = this.name.trim();
      if (!name || name.length > 40) throw new Error('Choisis un prénom de 40 caractères maximum.');
      validatePreferences(this.preferences());
      const me = await this.api.patch<Me>('/me', {
        name,
        preferences: { ...this.api.me()?.preferences, companionship: this.preferences() },
      });
      this.api.me.set(me);
      this.journeyStore.patchPreferences(this.preferences());
      this.dirty = false;
      this.success.set('Ton profil et tes préférences sont enregistrés.');
    });
  }
  favorite(key: FavoriteKey, place: MapLocation | null): void {
    const next = { ...this.favorites() };
    if (place) next[key] = place;
    else delete next[key];
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      this.favorites.set(next);
      this.success.set('Tes favoris ont été mis à jour sur cet appareil.');
    } catch {
      this.error.set('Le stockage local est indisponible. Ce favori n’a pas été enregistré.');
    }
  }
}
