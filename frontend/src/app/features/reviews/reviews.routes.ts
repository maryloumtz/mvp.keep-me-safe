import { Routes } from '@angular/router';

export const REVIEWS_ROUTES: Routes = [
  {
    path: ':routeId',
    loadComponent: () =>
      import('./pages/route-review/route-review.page').then((m) => m.RouteReviewPage),
  },
];
