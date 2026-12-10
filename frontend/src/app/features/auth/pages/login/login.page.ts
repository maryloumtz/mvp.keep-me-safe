import { OpeningState } from '../../../../shared/components/branding/opening-scene/opening-state';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import { PERSONAS, Persona } from '../../../../core/mvp/mvp.models';
import { AnimatedLogoComponent } from '../../../../shared/components/branding/animated-logo/animated-logo.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, AnimatedLogoComponent, IconComponent],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly opening = inject(OpeningState);
  private readonly presenceAnchor = viewChild.required<ElementRef<HTMLElement>>('presenceAnchor');
  private readonly mascotAnchor = viewChild.required<ElementRef<HTMLElement>>('mascotAnchor');
  ionViewDidEnter(): void {
    this.opening.connectLogin(
      this.presenceAnchor().nativeElement,
      this.mascotAnchor().nativeElement,
    );
  }

  private readonly builder = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(MvpApiService);
  private readonly formElement = viewChild.required<ElementRef<HTMLFormElement>>('loginForm');

  readonly form = this.builder.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });
  readonly submitted = signal(false);
  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly navigationError = signal('');

  async enterDemo(): Promise<void> {
    if (this.submitting()) return;
    this.submitted.set(true);
    this.navigationError.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formElement().nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }

    // Le compte est déduit de l'e-mail (alice@… → Alice) ; le mot de passe ne quitte pas l'appareil.
    this.submitting.set(true);
    try {
      const email = this.form.controls.email.value?.toLowerCase() ?? '';
      const fromEmail = PERSONAS.find((name) => email.split(/[@.+_-]/)[0] === name);
      const fromLink = this.route.snapshot.queryParamMap.get('demo');
      const persona =
        fromEmail ?? PERSONAS.find((name) => name === fromLink) ?? (this.api.me()?.id as Persona);
      await this.api.switchPersona(persona ?? 'camille');
      const navigated = await this.router.navigateByUrl('/home', { replaceUrl: true });
      if (!navigated) this.navigationError.set('Impossible d’ouvrir l’accueil. Réessayez.');
    } catch (error) {
      this.navigationError.set(
        error instanceof Error ? error.message : 'Impossible d’ouvrir l’accueil. Réessayez.',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  ionViewWillLeave(): void {
    // Ionic conserve les pages en mémoire : effacer aussi les champs en quittant l’écran.
    this.form.reset();
    this.submitted.set(false);
    this.showPassword.set(false);
    this.navigationError.set('');
  }
}
