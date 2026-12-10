import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'splash' },
  {
    path: '',
    loadComponent: () =>
      import('./layouts/auth-layout/auth-layout.component').then((m) => m.AuthLayoutComponent),
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'navigation',
    loadComponent: () =>
      import('./layouts/navigation-layout/navigation-layout.component').then(
        (m) => m.NavigationLayoutComponent,
      ),
    loadChildren: () =>
      import('./features/navigation/navigation.routes').then((m) => m.NAVIGATION_ROUTES),
  },
  {
    path: '',
    loadComponent: () =>
      import('./layouts/main-layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      {
        path: 'home',
        loadChildren: () => import('./features/home/home.routes').then((m) => m.HOME_ROUTES),
      },
      {
        path: 'routes',
        loadChildren: () => import('./features/routes/routes.routes').then((m) => m.ROUTES_ROUTES),
      },
      {
        path: 'reviews',
        loadChildren: () =>
          import('./features/reviews/reviews.routes').then((m) => m.REVIEWS_ROUTES),
      },
      {
        path: 'reports',
        loadChildren: () =>
          import('./features/reports/reports.routes').then((m) => m.REPORTS_ROUTES),
      },
      {
        path: 'trusted-contacts',
        loadChildren: () =>
          import('./features/trusted-contacts/trusted-contacts.routes').then(
            (m) => m.TRUSTED_CONTACTS_ROUTES,
          ),
      },
      {
        path: 'sos',
        loadChildren: () => import('./features/sos/sos.routes').then((m) => m.SOS_ROUTES),
      },
      {
        path: 'notifications',
        loadChildren: () =>
          import('./features/notifications/notifications.routes').then(
            (m) => m.NOTIFICATIONS_ROUTES,
          ),
      },
      {
        path: 'history',
        loadChildren: () =>
          import('./features/history/history.routes').then((m) => m.HISTORY_ROUTES),
      },
      {
        path: '',
        loadChildren: () =>
          import('./features/account/account.routes').then((m) => m.ACCOUNT_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: 'splash' },
];
