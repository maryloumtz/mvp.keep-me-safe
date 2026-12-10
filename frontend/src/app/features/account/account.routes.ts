import { Routes } from '@angular/router';

export const ACCOUNT_ROUTES: Routes = [
  { path: 'help', loadComponent: () => import('./pages/help/help.page').then((m) => m.HelpPage) },
  {
    path: 'account',
    loadComponent: () => import('./pages/account/account.page').then((m) => m.AccountPage),
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage),
  },
];
