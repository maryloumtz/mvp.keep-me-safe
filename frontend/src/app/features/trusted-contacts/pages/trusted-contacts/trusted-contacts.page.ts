import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import { normalizePhone } from '../../../account/data/support-helpers';
import { TrustedContact } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-trusted-contacts',
  standalone: true,
  imports: [FormsModule, RouterLink, SupportShellComponent],
  templateUrl: './trusted-contacts.page.html',
  styleUrl: './trusted-contacts.page.scss',
})
export class TrustedContactsPage extends SupportPage {
  readonly contacts = signal<TrustedContact[]>([]);
  readonly deleting = signal<string | null>(null);
  editing: string | null = null;
  name = '';
  phone = '';
  protected override onIdentityChanged(): void {
    this.contacts.set([]);
    this.reset();
    this.deleting.set(null);
  }
  protected async load(): Promise<() => void> {
    const contacts = await this.api.get<TrustedContact[]>('/trusted-contacts');
    return () => this.contacts.set(contacts);
  }
  edit(contact: TrustedContact): void {
    this.editing = contact.id;
    this.name = contact.name;
    this.phone = contact.phone;
    this.error.set('');
  }
  reset(): void {
    this.editing = null;
    this.name = '';
    this.phone = '';
  }
  save(): Promise<void> {
    return this.perform(async () => {
      const name = this.name.trim(),
        phone = normalizePhone(this.phone);
      if (!name || name.length > 80)
        throw new Error('Saisis un prénom ou un nom de 80 caractères maximum.');
      const body = { name, phone };
      if (this.editing)
        await this.api.patch<TrustedContact>(
          `/trusted-contacts/${encodeURIComponent(this.editing)}`,
          body,
        );
      else await this.api.post<TrustedContact>('/trusted-contacts', body);
      this.reset();
      await this.refresh();
      this.success.set('Ton contact a été enregistré.');
    });
  }
  remove(id: string): Promise<void> {
    return this.perform(async () => {
      await this.api.delete(`/trusted-contacts/${encodeURIComponent(id)}`);
      if (this.editing === id) this.reset();
      this.deleting.set(null);
      await this.refresh();
      this.success.set('Le contact a été retiré.');
    });
  }
}
