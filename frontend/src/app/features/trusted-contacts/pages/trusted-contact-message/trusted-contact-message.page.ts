import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import { ARRIVAL_MESSAGES, smsLink } from '../../../account/data/support-helpers';
import { TrustedContact } from '../../../../core/mvp/mvp.models';
import { environment } from '../../../../../environments/environment';
@Component({
  selector: 'app-trusted-contact-message',
  standalone: true,
  imports: [FormsModule, RouterLink, SupportShellComponent],
  templateUrl: './trusted-contact-message.page.html',
  styleUrl: './trusted-contact-message.page.scss',
})
export class TrustedContactMessagePage extends SupportPage {
  readonly templates = ARRIVAL_MESSAGES;
  readonly contacts = signal<TrustedContact[]>([]);
  readonly selected = signal<string[]>([]);
  readonly message = signal(ARRIVAL_MESSAGES[0]);
  readonly preview = computed(
    () =>
      `${this.message().trim()}\n\n${environment.smsSignature}${environment.publicAppUrl ? `\n${environment.publicAppUrl}` : ''}`,
  );
  readonly mobileComposer = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  protected override onIdentityChanged(): void {
    this.contacts.set([]);
    this.selected.set([]);
    this.message.set(ARRIVAL_MESSAGES[0]);
  }
  protected async load(): Promise<() => void> {
    const contacts = await this.api.get<TrustedContact[]>('/trusted-contacts');
    return () => {
      this.contacts.set(contacts);
      this.selected.update((ids) =>
        ids.filter((id) => contacts.some((contact) => contact.id === id)),
      );
    };
  }
  toggle(id: string): void {
    this.selected.update((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }
  selectAll(): void {
    this.selected.set(
      this.selected().length === this.contacts().length
        ? []
        : this.contacts().map((contact) => contact.id),
    );
  }
  compose(): void {
    this.error.set('');
    this.success.set('');
    try {
      if (!this.message().trim()) throw new Error('Écris un message avant d’ouvrir le composeur.');
      const phones = this.contacts()
        .filter((contact) => this.selected().includes(contact.id))
        .map((contact) => contact.phone);
      const url = smsLink(phones, this.preview(), /iPad|iPhone|iPod/i.test(navigator.userAgent));
      window.location.href = url;
      this.success.set(
        'Message préparé. Si le composeur s’ouvre, vérifie les destinataires puis envoie le SMS depuis ton téléphone. KeepMeSafe ne peut pas confirmer son envoi.',
      );
    } catch (error) {
      this.fail(error);
    }
  }
  copy(): Promise<void> {
    return this.perform(async () => {
      try {
        await navigator.clipboard.writeText(this.preview());
        this.success.set(
          'Message copié. Colle-le dans l’application de ton choix. Aucun message n’a été envoyé.',
        );
      } catch {
        throw new Error(
          'Copie automatique indisponible. Sélectionne le texte de la prévisualisation pour le copier manuellement.',
        );
      }
    });
  }
}
