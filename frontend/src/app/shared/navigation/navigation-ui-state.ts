import { Injectable, signal } from '@angular/core';

// État d’affichage partagé avec le layout, sans données de trajet ni de position.
@Injectable({ providedIn: 'root' })
export class NavigationUiState {
  readonly immersive = signal(false);
}
