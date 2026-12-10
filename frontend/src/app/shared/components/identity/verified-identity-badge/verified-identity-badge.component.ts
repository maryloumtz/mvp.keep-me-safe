import { Component, input } from '@angular/core';

/** Bouclier vert coché : identité vérifiée par carte nationale d'identité. */
@Component({
  selector: 'app-verified-identity-badge',
  standalone: true,
  imports: [],
  templateUrl: './verified-identity-badge.component.html',
  styleUrl: './verified-identity-badge.component.scss',
  host: {
    '[class.is-compact]': 'compact()',
    '[attr.role]': "compact() ? 'img' : null",
    '[attr.aria-label]': 'compact() ? label : null',
    '[title]': 'label',
  },
})
export class VerifiedIdentityBadgeComponent {
  /** Icône seule (à côté d'un prénom) ou icône + texte. */
  readonly compact = input(false);
  readonly label = 'Identité vérifiée · carte nationale d’identité';
}
