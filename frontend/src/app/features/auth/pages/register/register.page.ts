import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import { AnimatedLogoComponent } from '../../../../shared/components/branding/animated-logo/animated-logo.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';

const passwordsMatch = (group: AbstractControl): ValidationErrors | null =>
  group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };

// Même règle que le backend : 8+ caractères, majuscule, minuscule, chiffre, caractère spécial.
const strongPassword = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '');
  return value.length >= 8 &&
    /\p{Lu}/u.test(value) &&
    /\p{Ll}/u.test(value) &&
    /\d/u.test(value) &&
    /[^\p{L}\d]/u.test(value)
    ? null
    : { weak: true };
};

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AnimatedLogoComponent, IconComponent],
  templateUrl: './register.page.html',
  styleUrls: ['../login/login.page.scss', './register.page.scss'],
})
export class RegisterPage {
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly api = inject(MvpApiService);
  private readonly formElement = viewChild.required<ElementRef<HTMLFormElement>>('registerForm');

  readonly form = this.builder.group(
    {
      name: ['', [Validators.required, Validators.maxLength(40)]],
      age: [null as number | null, [Validators.required, Validators.min(1), Validators.max(120)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
      password: ['', [Validators.required, Validators.maxLength(128), strongPassword]],
      confirm: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );
  readonly submitted = signal(false);
  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');

  invalid(name: 'name' | 'age' | 'email' | 'password' | 'confirm'): boolean {
    const control = this.form.controls[name];
    const mismatch = name === 'confirm' && this.form.hasError('mismatch');
    return (control.invalid || mismatch) && (control.touched || this.submitted());
  }

  async submit(): Promise<void> {
    if (this.submitting()) return;
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formElement()
        .nativeElement.querySelector<HTMLInputElement>('input.ng-invalid, [aria-invalid="true"]')
        ?.focus();
      return;
    }
    this.submitting.set(true);
    try {
      const { name, age, email, password } = this.form.getRawValue();
      await this.api.register({
        name: name.trim(),
        age: Number(age),
        email: email.trim().toLowerCase(),
        password,
      });
      if (!(await this.router.navigateByUrl('/home', { replaceUrl: true })))
        this.error.set('Compte créé, mais impossible d’ouvrir l’accueil. Réessayez.');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Inscription impossible. Réessayez.');
    } finally {
      this.submitting.set(false);
    }
  }

  ionViewWillLeave(): void {
    this.form.reset();
    this.submitted.set(false);
    this.showPassword.set(false);
    this.error.set('');
  }
}
