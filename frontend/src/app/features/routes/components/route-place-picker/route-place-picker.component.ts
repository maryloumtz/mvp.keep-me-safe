import {
  Component,
  ElementRef,
  OnDestroy,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { MapLocation } from '../../../../shared/maps/map.types';
import { PlaceSearchService } from '../../../home/data/place-search.service';
import { readFavorites } from '../../../home/data/favorite-places';

@Component({
  selector: 'app-route-place-picker',
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: './route-place-picker.component.html',
  styleUrl: './route-place-picker.component.scss',
})
export class RoutePlacePickerComponent implements OnDestroy {
  readonly label = input.required<string>();
  readonly value = input<MapLocation | null>(null);
  readonly allowCurrent = input(false);
  readonly selected = output<MapLocation | null>();
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly query = signal('');
  readonly results = signal<MapLocation[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly searched = signal(false);
  readonly favorites = signal<{ name: string; place: MapLocation }[]>([]);
  private readonly service = inject(PlaceSearchService);
  private request?: AbortController;
  open(): void {
    this.query.set('');
    this.results.set([]);
    this.error.set('');
    this.searched.set(false);
    const saved = readFavorites();
    this.favorites.set(
      (
        [
          ['home', 'Maison'],
          ['school', 'École'],
          ['work', 'Travail'],
        ] as const
      ).flatMap(([key, name]) => (saved[key] ? [{ name, place: saved[key]! }] : [])),
    );
    this.dialog().nativeElement.showModal();
  }
  close(): void {
    this.request?.abort();
    this.busy.set(false);
    this.dialog().nativeElement.close();
  }
  choose(place: MapLocation | null): void {
    this.selected.emit(place);
    this.close();
  }
  async search(): Promise<void> {
    if (this.busy()) return;
    if (this.query().trim().length < 3) {
      this.error.set('Saisissez au moins 3 caractères.');
      return;
    }
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    this.busy.set(true);
    this.error.set('');
    this.searched.set(false);
    this.results.set([]);
    try {
      const results = await this.service.search(this.query(), request.signal);
      if (!request.signal.aborted) {
        this.results.set(results);
        this.searched.set(true);
      }
    } catch {
      if (!request.signal.aborted) this.error.set('Recherche indisponible. Réessayez.');
    } finally {
      if (this.request === request) this.busy.set(false);
    }
  }
  ngOnDestroy(): void {
    this.request?.abort();
  }
}
