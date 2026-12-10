import { BrandMascotComponent } from '../../../../shared/components/branding/brand-mascot/brand-mascot.component';
import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MvpApiService } from '../../../../core/mvp/mvp-api.service';
import { MapReport } from '../../../../core/mvp/mvp.models';
import { MapComponent } from '../../../../shared/components/maps/map/map.component';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { MapFiltersComponent } from '../../components/map-filters/map-filters.component';
import { MapLayers, MapLocation, MapPoint, MapView } from '../../../../shared/maps/map.types';
import { SafePlacesService, opening } from '../../../sos/data/safe-places.service';
import { PlaceSearchService } from '../../data/place-search.service';
import { FAVORITES_KEY, FavoriteKey, readFavorites } from '../../data/favorite-places';
import { WalkingJourneyComponent } from '../../../routes/components/walking-journey/walking-journey.component';
import { WalkingPosition, WalkingRoute } from '../../../routes/data/walking-route';
import { NavigationUiState } from '../../../../shared/navigation/navigation-ui-state';
import { validCoordinate } from '../../../account/data/support-helpers';

type Panel = 'menu' | 'search' | 'layers' | 'favorite';
/** En dessous de ce zoom, trop de lieux à l'écran pour rester lisible. */
const SAFE_PLACES_ZOOM = 12;
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    BrandMascotComponent,
    FormsModule,
    RouterLink,
    MapComponent,
    IconComponent,
    MapFiltersComponent,
    WalkingJourneyComponent,
  ],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage implements OnDestroy {
  readonly api = inject(MvpApiService);
  readonly reports = signal<MapReport[]>([]);
  private readonly visible = signal(false);
  private returningFromReport = false;
  constructor() {
    effect(() => {
      this.api.changes();
      if (this.visible() && this.api.me()) void this.loadReports();
    });
  }
  private async loadReports(): Promise<void> {
    try {
      const reports = await this.api.get<MapReport[]>('/reports/map');
      if (this.visible()) this.reports.set(reports);
    } catch {
      /* La carte reste utilisable ; aucun signalement chargé ne prouve l'absence de risque. */
    }
  }
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private pendingDestination: MapLocation | null = null;
  private handledRequest = '';
  ionViewWillEnter(): void {
    this.visible.set(true);
    this.pendingDestination = this.requestedDestination();
    // Un lieu choisi depuis l'écran SOS remplace le trajet mis en pause.
    if (this.pendingDestination) this.returningFromReport = false;
    if (this.returningFromReport) {
      this.navigationUi.immersive.set(true);
      this.returningFromReport = false;
      this.journey()?.start();
    }
    this.favorites.set(readFavorites());
    void this.api
      .ensureSession()
      .catch((error: unknown) =>
        this.notify(error instanceof Error ? error.message : 'Serveur indisponible.'),
      );
  }
  async logout(): Promise<void> {
    try {
      await this.api.logout();
      this.closePanel();
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'Déconnexion impossible. Réessayez.');
    }
  }
  readonly navigationUi = inject(NavigationUiState);
  readonly destination = signal<MapLocation | null>(null);
  readonly walkingRoute = signal<WalkingRoute | null>(null);
  readonly journey = viewChild(WalkingJourneyComponent);
  readonly map = viewChild.required(MapComponent);
  readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  readonly layers = signal<MapLayers>({ partners: true, areas: true, favorites: true });
  readonly panel = signal<Panel | null>(null);
  readonly message = signal('');
  readonly query = signal('');
  readonly busy = signal(false);
  readonly searched = signal(false);
  readonly searchError = signal('');
  readonly results = signal<MapLocation[]>([]);
  readonly favorites = signal(readFavorites());
  readonly favoriteKey = signal<FavoriteKey | null>(null);
  readonly favoriteOptions = [
    { key: 'home', label: 'Maison', icon: 'home' },
    { key: 'school', label: 'École', icon: 'school' },
    { key: 'work', label: 'Travail', icon: 'work' },
  ] as const;
  readonly favoriteTitle = computed(
    () => this.favoriteOptions.find((item) => item.key === this.favoriteKey())?.label ?? 'Favori',
  );
  readonly selectedFavorite = computed(() => {
    const key = this.favoriteKey();
    return key ? this.favorites()[key] : undefined;
  });
  readonly safePoints = signal<MapPoint[]>([]);
  readonly points = computed<MapPoint[]>(() => [
    ...this.safePoints(),
    ...this.favoriteOptions.flatMap((item) => {
      const place = this.favorites()[item.key];
      return place
        ? [{ ...place, id: item.key, label: item.label, kind: 'favorite' as const }]
        : [];
    }),
  ]);
  private readonly safePlaces = inject(SafePlacesService);
  private safeRequest = 0;
  private lastView?: MapView;
  private readonly searchService = inject(PlaceSearchService);
  private request?: AbortController;
  private messageTimer?: ReturnType<typeof setTimeout>;

  ionViewDidEnter(): void {
    const destination = this.pendingDestination;
    this.pendingDestination = null;
    if (destination) {
      this.navigationUi.immersive.set(false);
      this.map().focus(destination);
      this.prepareJourney(destination);
    } else this.map().locateOnArrival();
  }

  /** Destination transmise par l'écran SOS (`/home?lat=…&lng=…&label=…&at=…`), lue une seule fois. */
  private requestedDestination(): MapLocation | null {
    const params = this.route.snapshot.queryParamMap;
    const request = params.get('at') ?? '';
    if (!request || request === this.handledRequest) return null;
    this.handledRequest = request;
    const lat = Number(params.get('lat')),
      lng = Number(params.get('lng'));
    if (!params.has('lat') || !params.has('lng') || !validCoordinate({ lat, lng })) return null;
    return { lat, lng, label: (params.get('label') ?? 'Lieu sûr').slice(0, 160) };
  }

  toggleLayer(key: keyof MapLayers): void {
    this.layers.update((layers) => ({ ...layers, [key]: !layers[key] }));
    if (key === 'partners') {
      if (this.lastView) void this.showSafePlaces(this.lastView);
      if (this.layers().partners)
        this.notify(
          this.lastView && this.lastView.zoom < SAFE_PLACES_ZOOM
            ? 'Zoomez pour voir les commissariats et lieux sûrs proches.'
            : 'Commissariats, gendarmeries et lieux Angela affichés.',
        );
    } else if (this.layers()[key] && key === 'areas')
      this.notify('Aucune donnée de vigilance ajoutée pour le moment.');
  }

  /** Lieux sûrs de la zone visible, recalculés en direct à chaque déplacement de la carte. */
  async showSafePlaces(view: MapView): Promise<void> {
    this.lastView = view;
    const request = ++this.safeRequest;
    if (!this.layers().partners || view.zoom < SAFE_PLACES_ZOOM) {
      if (this.safePoints().length) this.safePoints.set([]);
      return;
    }
    try {
      const places = await this.safePlaces.inView(view);
      if (request !== this.safeRequest) return;
      const now = new Date();
      const next = places.map((place) => {
        const state = opening(place, now).label;
        const kind = place.kind === 'angela' ? ('angela' as const) : ('police' as const);
        return {
          id: `safe-${place.kind}-${place.lat}-${place.lng}`,
          lat: place.lat,
          lng: place.lng,
          kind,
          label: [
            place.name,
            place.kind === 'angela' ? 'Demandez Angela' : '',
            state,
            place.address,
          ]
            .filter(Boolean)
            .join(' · '),
        };
      });
      const current = this.safePoints();
      // Pas de nouveau signal si rien n'a changé : les marqueurs et bulles restent en place.
      if (
        next.length !== current.length ||
        next.some((point, i) => point.id !== current[i].id || point.label !== current[i].label)
      )
        this.safePoints.set(next);
    } catch {
      /* Données indisponibles : la carte reste utilisable sans les lieux sûrs. */
    }
  }

  openPanel(panel: Panel): void {
    this.panel.set(panel);
    if (!this.sheet().nativeElement.open) this.sheet().nativeElement.showModal();
  }
  closePanel(): void {
    this.sheet().nativeElement.close();
  }
  panelClosed(): void {
    this.request?.abort();
    this.busy.set(false);
    this.panel.set(null);
  }
  openSearch(key: FavoriteKey | null = null): void {
    this.favoriteKey.set(key);
    this.query.set('');
    this.results.set([]);
    this.searched.set(false);
    this.searchError.set('');
    this.openPanel('search');
  }
  openFavorite(key: FavoriteKey): void {
    this.favoriteKey.set(key);
    const saved = this.favorites()[key];
    if (saved) {
      this.map().focus(saved, key);
      this.openPanel('favorite');
    } else this.openSearch(key);
  }
  async search(): Promise<void> {
    if (this.busy()) return;
    if (this.query().trim().length < 3) {
      this.searchError.set('Saisissez au moins 3 caractères.');
      return;
    }
    this.request?.abort();
    const controller = new AbortController();
    this.request = controller;
    this.busy.set(true);
    this.searchError.set('');
    this.searched.set(false);
    this.results.set([]);
    try {
      const results = await this.searchService.search(this.query(), controller.signal);
      if (!controller.signal.aborted) {
        this.results.set(results);
        this.searched.set(true);
      }
    } catch {
      if (!controller.signal.aborted)
        this.searchError.set('Recherche indisponible. Vérifiez votre connexion et réessayez.');
    } finally {
      if (this.request === controller) this.busy.set(false);
    }
  }
  choosePlace(place: MapLocation): void {
    const key = this.favoriteKey();
    if (key) {
      this.favorites.update((favorites) => ({ ...favorites, [key]: place }));
      this.persistFavorites();
    }
    this.map().focus(place, key ?? undefined);
    this.closePanel();
    if (!key) this.prepareJourney(place);
  }
  prepareJourney(place: MapLocation): void {
    this.journey()?.close();
    this.walkingRoute.set(null);
    this.map().suspend();
    this.message.set('');
    this.destination.set({ ...place });
    this.closePanel();
  }
  prepareFavoriteJourney(): void {
    const place = this.selectedFavorite();
    if (place) this.prepareJourney(place);
  }
  closeJourney(): void {
    this.navigationUi.immersive.set(false);
    this.destination.set(null);
    this.walkingRoute.set(null);
    this.map().suspend();
  }
  trackPosition(position: WalkingPosition): void {
    this.map().trackPosition({
      ...position,
      label: `Votre position (précision : environ ${Math.round(position.accuracy)} m)`,
    });
  }
  locate(): void {
    const journey = this.journey();
    if (journey && (journey.state() === 'active' || journey.state() === 'paused'))
      journey.recenter();
    else this.map().locate();
  }
  removeFavorite(): void {
    const key = this.favoriteKey();
    if (!key) return;
    this.favorites.update((favorites) => {
      const next = { ...favorites };
      delete next[key];
      return next;
    });
    this.persistFavorites();
    this.closePanel();
  }
  notify(message: string): void {
    clearTimeout(this.messageTimer);
    this.message.set(message);
    this.messageTimer = setTimeout(() => this.message.set(''), 5000);
  }
  ionViewWillLeave(): void {
    this.visible.set(false);
    // Signaler ou ouvrir le SOS met le trajet en pause : on le retrouve au retour.
    if (/^\/(reports|sos)\b/.test(this.router.url) && this.destination()) {
      this.returningFromReport = true;
      this.journey()?.pause();
      this.navigationUi.immersive.set(false);
    } else {
      this.journey()?.close();
      this.closeJourney();
    }
    this.map().suspend();
    this.closePanel();
    this.request?.abort();
    clearTimeout(this.messageTimer);
    this.message.set('');
  }

  ngOnDestroy(): void {
    this.navigationUi.immersive.set(false);
    this.request?.abort();
    clearTimeout(this.messageTimer);
  }
  private persistFavorites(): void {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(this.favorites()));
      this.notify('Vos lieux ont été mis à jour sur cet appareil.');
    } catch {
      this.notify('Lieu conservé pour cette session seulement : stockage indisponible.');
    }
  }
}
