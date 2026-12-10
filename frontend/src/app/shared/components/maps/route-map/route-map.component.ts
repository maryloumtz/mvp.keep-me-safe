import { Component, input } from '@angular/core';
import { SharedRouteGeometry } from '../../../maps/shared-route-geometry';
import { MapComponent } from '../map/map.component';

@Component({
  selector: 'app-route-map',
  standalone: true,
  imports: [MapComponent],
  templateUrl: './route-map.component.html',
  styleUrl: './route-map.component.scss',
})
export class RouteMapComponent {
  readonly geometry = input.required<SharedRouteGeometry>();
}
