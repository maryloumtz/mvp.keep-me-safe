import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { OpeningState } from '../../../../shared/components/branding/opening-scene/opening-state';
@Component({
  selector: 'app-splash',
  standalone: true,
  templateUrl: './splash.page.html',
  styleUrl: './splash.page.scss',
})
export class SplashPage implements OnDestroy {
  readonly error = signal('');
  private readonly opening = inject(OpeningState);
  private readonly router = inject(Router);
  private preparation?: ReturnType<typeof setTimeout>;
  ionViewWillEnter(): void {
    this.error.set('');
    this.opening.begin();
    // La vraie page est préparée derrière la scène persistante, jamais dupliquée.
    this.preparation = setTimeout(() => void this.prepareLogin(), 0);
  }
  private async prepareLogin(): Promise<void> {
    try {
      if (!(await this.router.navigateByUrl('/login', { replaceUrl: true })))
        throw new Error('Navigation cancelled');
    } catch {
      this.opening.stop();
      this.error.set('La connexion n’a pas pu être ouverte.');
    }
  }
  ngOnDestroy(): void {
    clearTimeout(this.preparation);
  }
}
