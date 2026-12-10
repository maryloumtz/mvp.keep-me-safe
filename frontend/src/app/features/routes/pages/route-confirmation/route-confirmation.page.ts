import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { BackButtonComponent } from '../../../../shared/components/navigation/back-button/back-button.component';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { JourneySessionService } from '../../../navigation/data/journey-session.service';
import { BrandMascotComponent } from '../../../../shared/components/branding/brand-mascot/brand-mascot.component';
@Component({
  selector: 'app-route-confirmation',
  standalone: true,
  imports: [VerifiedIdentityBadgeComponent, BackButtonComponent, RouterLink, BrandMascotComponent],
  providers: [JourneySessionService],
  templateUrl: './route-confirmation.page.html',
  styleUrl: './route-confirmation.page.scss',
})
export class RouteConfirmationPage {
  readonly session = inject(JourneySessionService);
  readonly labels: Record<string, string> = {
    pending: 'Demande envoyée',
    accepted: 'Votre trajet est confirmé',
    declined: 'Demande refusée',
    cancelled: 'Demande annulée',
    expired: 'Demande expirée',
    shared: 'Votre trajet a démarré',
    completed: 'Trajet terminé',
  };
  ionViewWillLeave(): void {
    this.session.setActive(false);
  }
  ionViewDidEnter(): void {
    this.session.setActive(true);
  }
  constructor() {
    void this.session.open(inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '');
  }
}
