import { Routes } from '@angular/router';

export const ROUTES_ROUTES: Routes = [
  {
    path: 'search',
    loadComponent: () =>
      import('./pages/route-search/route-search.page').then((m) => m.RouteSearchPage),
  },
  {
    path: 'results',
    loadComponent: () =>
      import('./pages/route-search-results/route-search-results.page').then(
        (m) => m.RouteSearchResultsPage,
      ),
  },
  {
    path: 'details/:id',
    loadComponent: () =>
      import('./pages/route-details/route-details.page').then((m) => m.RouteDetailsPage),
  },
  {
    path: 'companion/:id',
    loadComponent: () =>
      import('./pages/companion-profile/companion-profile.page').then(
        (m) => m.CompanionProfilePage,
      ),
  },
  {
    path: 'confirmation/:id',
    loadComponent: () =>
      import('./pages/route-confirmation/route-confirmation.page').then(
        (m) => m.RouteConfirmationPage,
      ),
  },
];
