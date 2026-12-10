import { Routes } from '@angular/router';

export const TRUSTED_CONTACTS_ROUTES: Routes = [
  {
    path: 'message',
    loadComponent: () =>
      import('./pages/trusted-contact-message/trusted-contact-message.page').then(
        (m) => m.TrustedContactMessagePage,
      ),
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/trusted-contacts/trusted-contacts.page').then((m) => m.TrustedContactsPage),
  },
];
