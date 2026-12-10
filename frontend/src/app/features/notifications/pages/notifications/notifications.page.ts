import { Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import { ContactRequest, Journey, Notice } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [DatePipe, RouterLink, SupportShellComponent],
  templateUrl: './notifications.page.html',
  styleUrl: './notifications.page.scss',
})
export class NotificationsPage extends SupportPage {
  readonly notices = signal<Notice[]>([]);
  readonly journeys = signal<Journey[]>([]);
  readonly requests = signal<ContactRequest[]>([]);
  readonly unreadOnly = signal(false);
  protected override onIdentityChanged(): void {
    this.notices.set([]);
    this.journeys.set([]);
    this.requests.set([]);
  }
  protected async load(): Promise<() => void> {
    const [notices, journeys, requests] = await Promise.all([
      this.api.get<Notice[]>('/notifications'),
      this.api.get<Journey[]>('/journeys'),
      this.api.get<ContactRequest[]>('/contact-requests'),
    ]);
    return () => {
      this.notices.set(notices);
      this.journeys.set(journeys);
      this.requests.set(requests);
    };
  }
  visible(): Notice[] {
    return this.notices().filter((notice) => !this.unreadOnly() || !notice.read);
  }
  unreadCount(): number {
    return this.notices().filter((notice) => !notice.read).length;
  }
  pendingJourneys(): Journey[] {
    return this.journeys().filter(
      (journey) =>
        journey.status === 'pending' &&
        journey.participants.some(
          (person) => person.profile.id === this.api.me()?.id && !person.accepted,
        ),
    );
  }
  incoming(): ContactRequest[] {
    return this.requests().filter(
      (request) => request.to.id === this.api.me()?.id && request.status === 'pending',
    );
  }
  participants(journey: Journey): string {
    return journey.participants
      .filter((person) => person.profile.id !== this.api.me()?.id)
      .map((person) => person.profile.name)
      .join(', ');
  }
  read(notice: Notice): Promise<void> {
    return this.perform(async () => {
      await this.api.post(`/notifications/${encodeURIComponent(notice.id)}/read`);
      await this.refresh();
    });
  }
  respondJourney(journey: Journey, accept: boolean): Promise<void> {
    return this.perform(async () => {
      await this.api.post(`/journeys/${encodeURIComponent(journey.id)}/actions`, {
        action: accept ? 'accept' : 'decline',
        requestId: crypto.randomUUID(),
      });
      await this.refresh();
      this.success.set(
        accept ? 'Demande acceptée. Tu peux consulter le trajet.' : 'Demande refusée.',
      );
    });
  }
  respondContact(request: ContactRequest, accept: boolean): Promise<void> {
    return this.perform(async () => {
      await this.api.post(`/contact-requests/${encodeURIComponent(request.id)}/respond`, {
        accept,
      });
      await this.refresh();
      this.success.set(
        accept
          ? 'Ton accord a été enregistré. Aucune coordonnée personnelle n’est partagée automatiquement.'
          : 'Demande de contact refusée.',
      );
    });
  }
  blocked(id: string): boolean {
    return this.api.me()?.blockedIds.includes(id) ?? false;
  }
  block(request: ContactRequest): Promise<void> {
    return this.perform(async () => {
      await this.api.post('/blocks', { participantId: request.from.id });
      const me = await this.api.get<import('../../../../core/mvp/mvp.models').Me>('/me');
      this.api.me.set(me);
      await this.refresh();
      this.success.set('Cette personne est bloquée.');
    });
  }
}
