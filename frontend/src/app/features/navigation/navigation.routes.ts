import { Routes } from '@angular/router';

export const NAVIGATION_ROUTES: Routes = [
  {
    path: ':id/step-completed',
    loadComponent: () =>
      import('./pages/route-step-completed/route-step-completed.page').then(
        (m) => m.RouteStepCompletedPage,
      ),
  },
  {
    path: ':id/completed',
    loadComponent: () =>
      import('./pages/route-completed/route-completed.page').then((m) => m.RouteCompletedPage),
  },
  {
    path: ':id',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/route-navigation/route-navigation.page').then((m) => m.RouteNavigationPage),
  },
];
