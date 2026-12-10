import { Component } from '@angular/core';

/** Illustration décorative : conserver les indications utiles dans le texte adjacent. */
@Component({
  selector: 'app-brand-mascot',
  standalone: true,
  template:
    '<img src="assets/branding/mascot.svg" alt="" width="208" height="297" decoding="async" draggable="false" />',
  styles: `
    :host {
      display: block;
      width: var(--mascot-size, 96px);
      pointer-events: none;
    }
    img {
      display: block;
      width: 100%;
      height: auto;
      object-fit: contain;
    }
  `,
  host: { 'aria-hidden': 'true' },
})
export class BrandMascotComponent {}
