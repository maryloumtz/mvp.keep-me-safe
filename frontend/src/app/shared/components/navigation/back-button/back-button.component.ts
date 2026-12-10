import { Component, inject, input } from '@angular/core';
import { IonRouterOutlet, NavController } from '@ionic/angular';
import { IconComponent } from '../../icon/icon.component';

/**
 * Retour unique de l'application : revient à l'écran précédent de la pile Ionic,
 * ou à `fallback` quand la page a été ouverte directement (lien, rafraîchissement).
 */
@Component({
  selector: 'app-back-button',
  standalone: true,
  imports: [IconComponent],
  template: `<button
    type="button"
    class="back-button liquid-glass"
    [attr.aria-label]="label()"
    (click)="back()"
  >
    <app-icon name="back" />
  </button>`,
  styles: [
    `
      @use 'sass:color';
      @use '../../../../../variables' as theme;
      :host {
        display: inline-flex;
        flex-shrink: 0;
      }
      .back-button {
        width: 46px;
        height: 46px;
        display: grid;
        place-items: center;
        padding: 0;
        border-radius: 50%;
        color: inherit;
        cursor: pointer;
        border: 1px solid #ffffff30;
        --glass-tint: #{color.change(theme.$primary-color, $alpha: 0.92)};
      }
      .back-button:focus-visible {
        outline: 2px solid theme.$senary-color;
        outline-offset: 3px;
      }
    `,
  ],
})
export class BackButtonComponent {
  readonly fallback = input('/home');
  readonly label = input('Retour');
  private readonly nav = inject(NavController);
  private readonly outlet = inject(IonRouterOutlet, { optional: true });

  back(): void {
    if (this.outlet?.canGoBack()) void this.nav.back();
    else void this.nav.navigateBack(this.fallback());
  }
}
