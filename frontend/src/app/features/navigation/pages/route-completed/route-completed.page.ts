import { Component, computed, inject, effect } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NavigationGuidanceService } from '../../data/navigation-guidance.service';
import { JourneySessionService } from '../../data/journey-session.service';
import { BrandMascotComponent } from '../../../../shared/components/branding/brand-mascot/brand-mascot.component';
import { formatDistance, formatDuration } from '../../../routes/data/companion-routes';
@Component({
  selector: 'app-route-completed',
  standalone: true,
  imports: [RouterLink, BrandMascotComponent],
  providers: [JourneySessionService, NavigationGuidanceService],
  templateUrl: './route-completed.page.html',
  styleUrl: './route-completed.page.scss',
})
export class RouteCompletedPage {
  readonly session = inject(JourneySessionService);
  readonly formatDistance = formatDistance;
  readonly formatDuration = formatDuration;
  readonly totalDistance = computed(() => {
    const j = this.session.journey();
    return j ? (j.myBefore?.distance ?? 0) + j.shared.distance + (j.myAfter?.distance ?? 0) : 0;
  });
  readonly totalDuration = computed(() => {
    const j = this.session.journey();
    return j ? (j.myBefore?.duration ?? 0) + j.shared.duration + (j.myAfter?.duration ?? 0) : 0;
  });
  readonly share = computed(() =>
    Math.round(
      ((this.session.journey()?.shared.distance ?? 0) / Math.max(1, this.totalDistance())) * 100,
    ),
  );
  ionViewWillLeave(): void {
    this.session.setActive(false);
  }
  ionViewDidEnter(): void {
    this.session.setActive(true);
  }
  constructor() {
    const guidance = inject(NavigationGuidanceService);
    effect(() => {
      if (this.session.self()?.stage === 'arrived')
        guidance.publish({
          id: 'destination-arrived',
          text: 'Tu es bien arrivé à destination !',
          symbol: 'flag',
          distance: 0,
        });
    });
    void this.session.open(inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '');
  }
}
