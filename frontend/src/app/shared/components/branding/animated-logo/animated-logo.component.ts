import { Component, input } from '@angular/core';

@Component({
  selector: 'app-animated-logo',
  standalone: true,
  templateUrl: './animated-logo.component.html',
  styleUrl: './animated-logo.component.scss',
})
export class AnimatedLogoComponent {
  readonly animate = input(true);
}
