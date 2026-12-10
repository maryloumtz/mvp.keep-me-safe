import { Component, ElementRef, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
@Component({
  selector: 'app-route-header',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: ` <header>
      <button
        class="liquid-glass liquid-glass--interactive"
        type="button"
        aria-label="Ouvrir le menu"
        (click)="menuDialog().nativeElement.showModal()"
      >
        <app-icon name="menu" />
      </button>
      <div>
        <span class="eyebrow">Le chemin se partage</span>
        <h1>Trouve ton trajet</h1>
      </div>
    </header>
    <dialog #menu aria-label="Menu principal">
      <button type="button" aria-label="Fermer le menu" (click)="close()">
        <app-icon name="close" />
      </button>
      <nav>
        <a routerLink="/home" (click)="close()">Explorer la carte</a
        ><a routerLink="/account" (click)="close()">Mon profil</a
        ><a routerLink="/notifications" (click)="close()">Notifications</a
        ><a routerLink="/history/routes" (click)="close()">Historique des trajets</a
        ><a routerLink="/history/reports" (click)="close()">Mes signalements</a
        ><a routerLink="/trusted-contacts" (click)="close()">Contacts de confiance</a
        ><a routerLink="/help" (click)="close()">Aide et assistance</a
        ><a routerLink="/settings" (click)="close()">Paramètres</a>
      </nav>
    </dialog>`,
  styleUrl: './route-header.component.scss',
})
export class RouteHeaderComponent {
  readonly menuDialog = viewChild.required<ElementRef<HTMLDialogElement>>('menu');
  close(): void {
    this.menuDialog().nativeElement.close();
  }
}
