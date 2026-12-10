import { Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../../account/data/support-page';
import { SupportShellComponent } from '../../../account/components/support-shell.component';
import { JOURNEY_LABELS } from '../../../account/data/support-helpers';
import { Journey } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-route-history',
  standalone: true,
  imports: [DatePipe, RouterLink, SupportShellComponent],
  templateUrl: './route-history.page.html',
  styleUrl: './route-history.page.scss',
})
export class RouteHistoryPage extends SupportPage {
  readonly journeys = signal<Journey[]>([]);
  readonly labels = JOURNEY_LABELS;
  readonly filter = signal('all');
  protected override onIdentityChanged(): void {
    this.journeys.set([]);
  }
  protected async load(): Promise<() => void> {
    const journeys = await this.api.get<Journey[]>('/journeys');
    return () => this.journeys.set(journeys);
  }
  visible(): Journey[] {
    return this.journeys().filter(
      (journey) =>
        this.filter() === 'all' ||
        (this.filter() === 'active'
          ? ['pending', 'accepted', 'shared'].includes(journey.status) &&
            this.myStage(journey) !== 'arrived'
          : this.myStage(journey) === 'arrived' ||
            ['completed', 'cancelled', 'declined', 'expired'].includes(journey.status)),
    );
  }
  participants(journey: Journey): string {
    return journey.participants
      .filter((person) => person.profile.id !== this.api.me()?.id)
      .map((person) => person.profile.name)
      .join(', ');
  }
  myStage(journey: Journey): string {
    return (
      journey.participants.find((person) => person.profile.id === this.api.me()?.id)?.stage ?? ''
    );
  }
}
