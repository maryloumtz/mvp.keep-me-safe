import { Component, input, output } from '@angular/core';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { MapLayers } from '../../../../shared/maps/map.types';

@Component({
  selector: 'app-map-filters',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './map-filters.component.html',
  styleUrl: './map-filters.component.scss',
})
export class MapFiltersComponent {
  readonly layers = input.required<MapLayers>();
  readonly changed = output<keyof MapLayers>();
}
