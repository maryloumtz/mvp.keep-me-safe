import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { BackButtonComponent } from '../../../../shared/components/navigation/back-button/back-button.component';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import type { Profile } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-companion-profile',
  standalone: true,
  imports: [VerifiedIdentityBadgeComponent, BackButtonComponent],
  templateUrl: './companion-profile.page.html',
  styleUrl: './companion-profile.page.scss',
})
export class CompanionProfilePage {
  readonly api = inject(MvpApiService);
  readonly profile = signal<Profile | null>(null);
  readonly error = signal('');
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  constructor() {
    void this.load();
  }
  private async load(): Promise<void> {
    try {
      await this.api.ensureSession();
      this.profile.set(
        (await this.api.get<Profile[]>('/profiles')).find((p) => p.id === this.id) ?? null,
      );
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Profil indisponible.');
    }
  }
}
