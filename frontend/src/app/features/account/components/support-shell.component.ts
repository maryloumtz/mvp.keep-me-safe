import { Component, input, output } from '@angular/core';
import { BackButtonComponent } from '../../../shared/components/navigation/back-button/back-button.component';
import { BrandLandscapeComponent } from '../../../shared/components/branding/brand-landscape/brand-landscape.component';
@Component({
  selector: 'app-support-shell',
  standalone: true,
  imports: [BackButtonComponent, BrandLandscapeComponent],
  template: ` <app-brand-landscape variant="contours" />
    <main class="mvp-page">
      <header class="support-heading">
        <div class="support-bar">
          <app-back-button [fallback]="backTo()" />
          <span class="eyebrow">{{ eyebrow() }}</span>
        </div>
        <h1>{{ title() }}</h1>
        <p class="mvp-muted">{{ subtitle() }}</p>
      </header>
      @if (!online()) {
        <p class="mvp-error" role="status">
          Connexion interrompue. Tes données seront actualisées au retour du réseau.
        </p>
      }
      @if (error()) {
        <div class="mvp-error" role="alert">
          <p>{{ error() }}</p>
          <button class="mvp-secondary" type="button" (click)="retry.emit()">Réessayer</button>
        </div>
      }
      @if (loading()) {
        <p class="mvp-muted" role="status">Actualisation…</p>
      }
      <ng-content />
    </main>`,
  styles: [
    `
      :host {
        display: block;
        position: relative;
        min-height: 100%;
        isolation: isolate;
      }
      .support-heading {
        margin-bottom: 28px;
      }
      .support-bar {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 18px;
      }
      .eyebrow {
        display: block;
        font-size: 10px;
        letter-spacing: 1.6px;
        text-transform: uppercase;
        color: var(--mvp-accent);
      }
      h1 {
        font-size: clamp(28px, 7vw, 38px);
        letter-spacing: -0.04em;
        margin: 10px 0;
        line-height: 1.12;
      }
      .support-heading p {
        line-height: 1.6;
        max-width: 45ch;
      }
      app-brand-landscape {
        z-index: -1;
        pointer-events: none;
      }
    `,
  ],
})
export class SupportShellComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly eyebrow = input('Ton espace · KeepMeSafe');
  /** Page ouverte quand il n'y a pas d'écran précédent dans l'application. */
  readonly backTo = input('/home');
  readonly error = input('');
  readonly loading = input(false);
  readonly online = input(true);
  readonly retry = output<void>();
}
