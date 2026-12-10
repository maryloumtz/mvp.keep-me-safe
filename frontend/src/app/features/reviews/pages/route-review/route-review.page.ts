import { VerifiedIdentityBadgeComponent } from '../../../../shared/components/identity/verified-identity-badge/verified-identity-badge.component';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import { ContactRequest, Journey, Me, Profile, Review } from '../../../../core/mvp/mvp.models';
interface ReviewDraft {
  stars: number;
  comment: string;
  message: string;
  reviewRequestId: string;
  contactRequestId: string;
}
@Component({
  selector: 'app-route-review',
  standalone: true,
  imports: [VerifiedIdentityBadgeComponent, FormsModule, RouterLink, SupportShellComponent],
  templateUrl: './route-review.page.html',
  styleUrl: './route-review.page.scss',
})
export class RouteReviewPage extends SupportPage {
  readonly journey = signal<Journey | null>(null);
  readonly reviews = signal<Review[]>([]);
  readonly requests = signal<ContactRequest[]>([]);
  readonly stars = [1, 2, 3, 4, 5];
  drafts: Record<string, ReviewDraft> = {};
  get journeyId(): string {
    return this.route.snapshot.paramMap.get('routeId') ?? '';
  }
  protected override onIdentityChanged(): void {
    this.journey.set(null);
    this.reviews.set([]);
    this.requests.set([]);
    this.drafts = {};
  }
  protected async load(): Promise<() => void> {
    const [journey, reviews, requests, me] = await Promise.all([
      this.api.get<Journey>(`/journeys/${encodeURIComponent(this.journeyId)}`),
      this.api.get<Review[]>('/reviews'),
      this.api.get<ContactRequest[]>('/contact-requests'),
      this.api.get<Me>('/me'),
    ]);
    return () => {
      this.journey.set(journey);
      this.reviews.set(reviews);
      this.requests.set(requests);
      this.api.me.set(me);
      for (const person of journey.participants) {
        this.drafts[person.profile.id] ??= {
          stars: 0,
          comment: '',
          message: '',
          reviewRequestId: crypto.randomUUID(),
          contactRequestId: crypto.randomUUID(),
        };
      }
    };
  }
  participants(): Profile[] {
    return (
      this.journey()
        ?.participants.filter(
          (person) => person.profile.id !== this.api.me()?.id && person.accepted,
        )
        .map((person) => person.profile) ?? []
    );
  }
  eligible(): boolean {
    return (
      !!this.journey()?.startedAt &&
      this.journey()?.participants.find((person) => person.profile.id === this.api.me()?.id)
        ?.stage === 'arrived'
    );
  }
  saved(id: string): Review | undefined {
    return this.reviews().find(
      (review) => review.journeyId === this.journeyId && review.participantId === id,
    );
  }
  contact(id: string): ContactRequest | undefined {
    return this.requests().find(
      (request) =>
        request.journeyId === this.journeyId &&
        ((request.to.id === id && request.from.id === this.api.me()?.id) ||
          (request.from.id === id && request.to.id === this.api.me()?.id)),
    );
  }
  blocked(id: string): boolean {
    return this.api.me()?.blockedIds.includes(id) ?? false;
  }
  review(person: Profile): Promise<void> {
    return this.perform(async () => {
      const draft = this.drafts[person.id];
      if (!draft || draft.stars < 1 || draft.stars > 5)
        throw new Error('Choisis entre une et cinq étoiles.');
      await this.api.post('/reviews', {
        journeyId: this.journeyId,
        participantId: person.id,
        stars: draft.stars,
        comment: draft.comment.trim(),
        requestId: draft.reviewRequestId,
      });
      await this.refresh();
      this.success.set(`Ton avis sur l’accompagnement avec ${person.name} a été enregistré.`);
    });
  }
  requestContact(person: Profile): Promise<void> {
    return this.perform(async () => {
      const draft = this.drafts[person.id];
      if (!draft?.message.trim())
        throw new Error('Écris un court message pour ta demande de contact.');
      await this.api.post('/contact-requests', {
        journeyId: this.journeyId,
        participantId: person.id,
        message: draft.message.trim(),
        requestId: draft.contactRequestId,
      });
      await this.refresh();
      this.success.set('Ta demande a été envoyée. L’autre personne peut l’accepter ou la refuser.');
    });
  }
  block(person: Profile): Promise<void> {
    return this.perform(async () => {
      await this.api.post('/blocks', { participantId: person.id });
      await this.refresh();
      this.success.set(
        `${person.name} est maintenant bloqué·e. Tu peux gérer tes blocages dans les paramètres.`,
      );
    });
  }
}
