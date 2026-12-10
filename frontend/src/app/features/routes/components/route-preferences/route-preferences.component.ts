import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CompanionPreferences,
  EMPTY_PREFERENCES,
  validatePreferences,
} from '../../data/companion-routes';
@Component({
  selector: 'app-route-preferences',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './route-preferences.component.html',
  styleUrl: './route-preferences.component.scss',
})
export class RoutePreferencesComponent {
  readonly value = input<CompanionPreferences>(EMPTY_PREFERENCES);
  readonly changed = output<Partial<CompanionPreferences>>();
  readonly error = computed(() => {
    try {
      validatePreferences(this.value());
      return '';
    } catch (error) {
      return error instanceof Error ? error.message : 'Préférences invalides.';
    }
  });
  patch(change: Partial<CompanionPreferences>): void {
    this.changed.emit(change);
  }
}
