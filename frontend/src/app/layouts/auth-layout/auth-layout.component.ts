import { BrandLandscapeComponent } from '../../shared/components/branding/brand-landscape/brand-landscape.component';
import { Component, DestroyRef, inject } from '@angular/core';
import { IonRouterOutlet } from '@ionic/angular';
import { NavigationStart, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OpeningSceneComponent } from '../../shared/components/branding/opening-scene/opening-scene.component';
import { OpeningState } from '../../shared/components/branding/opening-scene/opening-state';
@Component({
  selector: 'app-auth-layout',
  standalone: true,
  host: { class: 'ion-page' },
  imports: [IonRouterOutlet, OpeningSceneComponent, BrandLandscapeComponent],
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.scss',
})
export class AuthLayoutComponent {
  readonly opening = inject(OpeningState);
  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (
          event instanceof NavigationStart &&
          !['/', '/splash', '/login'].includes(event.url.split(/[?#]/)[0])
        )
          this.opening.stop();
      });
    inject(DestroyRef).onDestroy(() => this.opening.stop());
  }
}
