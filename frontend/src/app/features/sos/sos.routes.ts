import { Routes } from '@angular/router';

export const SOS_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/sos/sos.page').then((m) => m.SosPage),
  },
];
