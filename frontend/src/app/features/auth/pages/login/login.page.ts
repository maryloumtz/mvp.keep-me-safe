import { OpeningState } from '../../../../shared/components/branding/opening-scene/opening-state';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MvpApiError, MvpApiService } from '../../../../core/mvp/mvp-api.service';
import { PERSONAS, Persona } from '../../../../core/mvp/mvp.models';
import { AnimatedLogoComponent } from '../../../../shared/components/branding/animated-logo/animated-logo.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AnimatedLogoComponent, IconComponent],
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

    this.submitting.set(true);
    try {
      const email = this.form.controls.email.value.trim().toLowerCase();
      try {
        await this.api.login(email, this.form.controls.password.value);
      } catch (error) {
        // Profils de démonstration sans mot de passe : alice@… → Alice, ou lien ?demo=alice.
        const fromEmail = PERSONAS.find((name) => email.split(/[@.+_-]/)[0] === name);
        const fromLink = this.route.snapshot.queryParamMap.get('demo');
        const persona = fromEmail ?? PERSONAS.find((name) => name === fromLink);
        if (!(error instanceof MvpApiError) || error.status !== 401 || !persona) throw error;
        await this.api.switchPersona(persona as Persona);
      }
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
