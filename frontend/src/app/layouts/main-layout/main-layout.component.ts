import { Component, inject } from '@angular/core';
import { NavigationUiState } from '../../shared/navigation/navigation-ui-state';
import { IonRouterOutlet } from '@ionic/angular';
import { AppHeaderComponent } from '../../shared/components/navigation/app-header/app-header.component';
import { BurgerMenuComponent } from '../../shared/components/navigation/burger-menu/burger-menu.component';
import { BottomNavigationComponent } from '../../shared/components/navigation/bottom-navigation/bottom-navigation.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  host: { class: 'ion-page' },
  imports: [IonRouterOutlet, AppHeaderComponent, BurgerMenuComponent, BottomNavigationComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  readonly navigationUi = inject(NavigationUiState);
}
