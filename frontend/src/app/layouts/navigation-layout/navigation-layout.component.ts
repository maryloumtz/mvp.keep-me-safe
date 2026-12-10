import { Component } from '@angular/core';
import { IonRouterOutlet } from '@ionic/angular';

@Component({
  selector: 'app-navigation-layout',
  standalone: true,
  host: { class: 'ion-page' },
  imports: [IonRouterOutlet],
  templateUrl: './navigation-layout.component.html',
  styleUrl: './navigation-layout.component.scss',
})
export class NavigationLayoutComponent {}
