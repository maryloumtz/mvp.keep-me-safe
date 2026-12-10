import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompanionOffer, formatDistance, formatDuration } from '../../data/companion-routes';
@Component({
  selector: 'app-route-result-card',
  standalone: true,
  imports: [RouterLink, VerifiedIdentityBadgeComponent],
  templateUrl: './route-result-card.component.html',
  styleUrl: './route-result-card.component.scss',
})
export class RouteResultCardComponent {
  readonly offer = input.required<CompanionOffer>();
  readonly verified = computed(() => this.offer().members.every((member) => member.verified));
  readonly identityLabel = computed(() =>
    this.offer().members.some((member) => member.verified)
      ? 'Identités partiellement vérifiées'
      : 'Identité non vérifiée',
  );
  readonly departure = input.required<number>();
  readonly formatDistance = formatDistance;
  readonly formatDuration = formatDuration;
  readonly time = computed(() =>
    new Date(this.departure() + this.offer().departureOffset * 60000).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  );
}
