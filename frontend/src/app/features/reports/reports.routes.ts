import { Routes } from '@angular/router';

export const REPORTS_ROUTES: Routes = [
  {
    path: 'create',
    loadComponent: () => import('./pages/report/report.page').then((m) => m.ReportPage),
  },
];
