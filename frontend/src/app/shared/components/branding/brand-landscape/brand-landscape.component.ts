import { Component, input } from '@angular/core';

@Component({
  selector: 'app-brand-landscape',
  standalone: true,
  templateUrl: './brand-landscape.component.html',
  styleUrl: './brand-landscape.component.scss',
  host: {
    'aria-hidden': 'true',
    '[class.is-animated]': 'animate()',
    '[class.is-journey]': "variant() === 'journey'",
    '[class.is-contours]': "variant() === 'contours'",
  },
})
export class BrandLandscapeComponent {
  readonly variant = input<'journey' | 'contours' | 'ambient'>('contours');
  readonly animate = input(false);
  readonly contourScales = [1, 0.88, 0.76, 0.64, 0.52, 0.4, 0.28];
  readonly journeyPath =
    'M 400 1060 C 560 850 -140 850 60 670 C 180 560 550 580 350 460 C 210 380 140 350 250 280 C 330 230 245 205 255 165';
}
