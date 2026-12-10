import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
@Component({
  selector: 'app-route-step-completed',
  standalone: true,
  template: '<p class="mvp-page">Reprise de ton trajet…</p>',
})
export class RouteStepCompletedPage {
  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id');
    void inject(Router).navigate(['/navigation', id], { replaceUrl: true });
  }
}
