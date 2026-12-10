import { Routes } from '@angular/router';

export const HISTORY_ROUTES: Routes = [
  {
    path: 'routes',
    loadComponent: () =>
      import('./pages/route-history/route-history.page').then((m) => m.RouteHistoryPage),
  },
  {
    path: 'reports',
    loadComponent: () =>
      import('./pages/report-history/report-history.page').then((m) => m.ReportHistoryPage),
  },
];
