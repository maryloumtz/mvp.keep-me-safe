import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  Map as LibreMap,
  Marker,
  Popup,
  AttributionControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import type { ExpressionSpecification } from 'maplibre-gl';
import { MAP_CONFIG } from '../../../maps/map.config';
import { createMapStyle, MapPalette } from '../../../maps/map-style';
import { MapArea, MapLayers, MapLocation, MapPoint, MapView } from '../../../maps/map.types';
import type { MapReport } from '../../../../core/mvp/mvp.models';
import { SharedRouteGeometry } from '../../../maps/shared-route-geometry';

/** Distance approximative (projection équirectangulaire), suffisante sous quelques kilomètres. */
function approximateMeters(a: readonly number[], b: readonly number[]): number {
  const x = (b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot(x, b[1] - a[1]) * 111320;
}

@Component({
  selector: 'app-map',
  standalone: true,
  templateUrl: './map.component.html',
  styleUrl: './map.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class MapComponent implements AfterViewInit, OnDestroy {
  readonly points = input<readonly MapPoint[]>([]);
  readonly reports = input<readonly MapReport[]>([]);
  readonly areas = input<readonly MapArea[]>([]);
  readonly route = input<readonly [number, number][] | null>(null);
  readonly sharedRoute = input<SharedRouteGeometry | null>(null);
  readonly travelled = input<readonly [number, number][] | null>(null);
  readonly layers = input<MapLayers>({ partners: true, areas: true, favorites: true });
  readonly status = output<string>();
  readonly viewChanged = output<MapView>();
  readonly locating = signal(false);
  readonly tileError = signal(false);
  readonly unsupported = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private map?: LibreMap;
  private readonly markers = new Map<string, Marker>();
  private readonly sharedRouteMarkers: Marker[] = [];
  private readonly reportMarkers: Marker[] = [];
  private destination?: Marker;
  private position?: Marker;
  private selectedFavorite?: string;
  private resize?: ResizeObserver;
  private destroyed = false;
  private initFrame = 0;
  private locationRequest = 0;
  private locateWhenReady = false;
  private palette?: MapPalette;
  private followingUser = false;
  private fittedRoute: readonly [number, number][] | null = null;

  constructor() {
    effect(() => this.drawLayers(this.points(), this.areas(), this.layers()));
    effect(() => this.drawRoute(this.route()));
    effect(() => this.drawSharedRoute(this.sharedRoute()));
    effect(() => this.drawTravelled(this.travelled()));
    effect(() => this.drawReports(this.reports()));
  }

  ngAfterViewInit(): void {
    // Ionic attache la vue après sa création : attendre son insertion pour lire les tokens CSS.
    const initialize = () => {
      if (this.destroyed) return;
      if (!this.canvas().nativeElement.isConnected) {
        this.initFrame = requestAnimationFrame(initialize);
        return;
      }
      this.initializeMap();
    };
    this.initFrame = requestAnimationFrame(initialize);
  }

  private initializeMap(): void {
    const container = this.canvas().nativeElement;
    const css = getComputedStyle(container);
    const token = (name: string) => css.getPropertyValue(`--map-${name}`).trim();
    this.palette = {
      background: token('background'),
      park: token('park'),
      water: token('water'),
      road: token('road'),
      mainRoad: token('main-road'),
      text: token('text'),
    };
    setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href);
    try {
      this.map = new LibreMap({
        container,
        style: createMapStyle(this.palette),
        center: MAP_CONFIG.initialCenter,
        zoom: MAP_CONFIG.initialZoom,
        minZoom: 3,
        maxZoom: 19,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        renderWorldCopies: false,
      });
    } catch {
      this.unsupported.set(true);
      return;
    }
    this.map.touchZoomRotate.disableRotation();
    this.map.addControl(new AttributionControl({ compact: false }), 'bottom-right');
    this.map
      .getCanvas()
      .setAttribute(
        'aria-label',
        'Carte interactive. Flèches pour déplacer, plus et moins pour zoomer.',
      );
    this.map.on('error', () => {
      this.tileError.set(true);
    });
    this.map.on('style.load', () => {
      this.addAreaLayers();
      this.drawLayers(this.points(), this.areas(), this.layers());
      this.drawSharedRoute(this.sharedRoute());
      this.drawRoute(this.route());
      this.drawTravelled(this.travelled());
      this.drawReports(this.reports());
    });
    this.resize = new ResizeObserver(() => {
      this.map?.resize();
      if (this.sharedRoute()) this.fitSharedRoute();
    });
    this.resize.observe(container);
    const emitView = () => {
      if (!this.map) return;
      const bounds = this.map.getBounds();
      this.viewChanged.emit({
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
        zoom: this.map.getZoom(),
      });
    };
    this.map.on('load', emitView);
    this.map.on('moveend', emitView);
    this.map.on('dragstart', () => this.suspend());
    this.map.on('zoomstart', (event) => {
      if (event.originalEvent) this.suspend();
    });
    if (this.locateWhenReady) {
      this.locateWhenReady = false;
      this.locate();
    }
  }

  focus(location: MapLocation, favoriteId?: string): void {
    if (!this.map) return;
    this.suspend();
    this.map.jumpTo({ center: [location.lng, location.lat], zoom: 16 });
    this.destination?.remove();
    this.destination = undefined;
    this.selectedFavorite = favoriteId;
    if (favoriteId) {
      const marker = this.markers.get(favoriteId);
      if (marker && !marker.getPopup()?.isOpen()) marker.togglePopup();
    } else {
      this.destination = this.createMarker(location, 'destination').addTo(this.map);
      this.destination.togglePopup();
    }
  }

  zoom(delta: number): void {
    if (this.map) this.map.jumpTo({ zoom: Math.min(19, Math.max(3, this.map.getZoom() + delta)) });
  }
  retryTiles(): void {
    if (this.map && this.palette) {
      this.tileError.set(false);
      this.map.setStyle(createMapStyle(this.palette), { diff: false });
    }
  }
  suspend(): void {
    this.followingUser = false;
    this.locateWhenReady = false;
    this.locationRequest++;
    this.locating.set(false);
  }

  followUser(): void {
    this.followingUser = true;
  }

  clearPosition(): void {
    this.position?.remove();
    this.position = undefined;
    this.followingUser = false;
  }

  trackPosition(point: MapLocation): void {
    if (!this.map) return;
    if (!this.position) this.position = this.createMarker(point, 'position').addTo(this.map);
    else {
      this.position.setLngLat([point.lng, point.lat]);
      this.position.getPopup()?.setText(point.label);
    }
    if (this.followingUser) this.map.jumpTo({ center: [point.lng, point.lat], zoom: 17 });
  }

  private drawSharedRoute(geometry: SharedRouteGeometry | null): void {
    for (const marker of this.sharedRouteMarkers) marker.remove();
    this.sharedRouteMarkers.length = 0;
    if (!this.map || !this.map.getSource('community-areas')) return;

    let source = this.map.getSource<GeoJSONSource>('shared-route');
    if (!source && geometry) {
      const css = getComputedStyle(this.canvas().nativeElement);
      this.map.addSource('shared-route', {
        type: 'geojson',
        attribution: 'Itinéraire : IGN / BD TOPO',
        data: { type: 'FeatureCollection', features: [] },
      });
      const route = css.getPropertyValue('--map-route').trim();
      const core = css.getPropertyValue('--map-route-core').trim();
      const together: ExpressionSpecification = ['==', ['get', 'segment'], 'shared'];
      // Néon : la lueur suit tout le trajet, plus intense sur la portion commune.
      this.map.addLayer({
        id: 'shared-route-halo',
        type: 'line',
        source: 'shared-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': route,
          'line-width': ['case', together, 20, 14],
          'line-opacity': ['case', together, 0.16, 0.08],
          'line-blur': 9,
        },
      });
      this.map.addLayer({
        id: 'shared-route-glow',
        type: 'line',
        source: 'shared-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': route,
          'line-width': ['case', together, 10, 7],
          'line-opacity': ['case', together, 0.4, 0.2],
          'line-blur': 3,
        },
      });
      this.map.addLayer({
        id: 'shared-route-solo',
        type: 'line',
        source: 'shared-route',
        filter: ['==', ['get', 'segment'], 'solo'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': css.getPropertyValue('--map-solo').trim(),
          'line-width': 4,
          'line-dasharray': [1.5, 1.8],
        },
      });
      this.map.addLayer({
        id: 'shared-route-together',
        type: 'line',
        source: 'shared-route',
        filter: together,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': route, 'line-width': 6 },
      });
      this.map.addLayer({
        id: 'shared-route-core',
        type: 'line',
        source: 'shared-route',
        filter: together,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': core, 'line-width': 1.5, 'line-opacity': 0.8, 'line-blur': 0.5 },
      });
      source = this.map.getSource<GeoJSONSource>('shared-route');
    }
    source?.setData({
      type: 'FeatureCollection',
      features: geometry
        ? [geometry.soloBefore, geometry.shared, geometry.soloAfter].map((coordinates, index) => ({
            type: 'Feature' as const,
            properties: { segment: index === 1 ? 'shared' : 'solo' },
            geometry: { type: 'LineString' as const, coordinates },
          }))
        : [],
    });
    if (!geometry) return;

    const stops = [
      {
        coordinates: geometry.soloBefore[0] ?? geometry.shared[0],
        label: 'Départ',
        kind: 'start',
        symbol: 'D',
      },
      { coordinates: geometry.shared[0], label: 'Rencontre', kind: 'meeting', symbol: 'R' },
      {
        coordinates: geometry.shared[geometry.shared.length - 1],
        label: 'Séparation',
        kind: 'separation',
        symbol: 'S',
      },
      {
        coordinates:
          geometry.soloAfter[geometry.soloAfter.length - 1] ??
          geometry.shared[geometry.shared.length - 1],
        label: 'Arrivée',
        kind: 'end',
        symbol: 'A',
      },
    ];
    // Étapes quasi confondues (ex. rendez-vous devant chez soi) : chaque repère reste,
    // mais une seule étiquette réunit leurs noms pour éviter les chevauchements.
    const merged = stops.map((stop) => ({ ...stop, caption: stop.label, merged: false }));
    let anchor = merged[0];
    for (const stop of merged.slice(1)) {
      if (approximateMeters(anchor.coordinates, stop.coordinates) < 120) {
        anchor.caption += ` · ${stop.label}`;
        anchor.merged = true;
        stop.caption = '';
      } else {
        anchor = stop;
      }
    }
    for (const stop of merged) {
      const marker = this.createMarker(
        {
          lng: stop.coordinates[0],
          lat: stop.coordinates[1],
          label: stop.label,
        },
        `route-${stop.kind}`,
      );
      const element = marker.getElement();
      element.classList.add('kms-map-marker--route');
      if (stop.merged) element.classList.add('kms-map-marker--route-merged');
      const symbol = document.createElement('span');
      symbol.textContent = stop.symbol;
      symbol.setAttribute('aria-hidden', 'true');
      element.append(symbol);
      if (stop.caption) {
        const label = document.createElement('span');
        label.className = 'kms-map-marker__label';
        label.textContent = stop.caption;
        label.setAttribute('aria-hidden', 'true');
        element.append(label);
      }
      this.sharedRouteMarkers.push(marker.addTo(this.map));
    }
    if (!this.route()) this.fitSharedRoute();
  }

  fitSharedRoute(): void {
    const geometry = this.sharedRoute();
    if (!this.map || !geometry || !this.map.getSource('shared-route')) return;
    let west = Infinity,
      east = -Infinity,
      south = Infinity,
      north = -Infinity;
    for (const segment of [geometry.soloBefore, geometry.shared, geometry.soloAfter]) {
      for (const [lng, lat] of segment) {
        west = Math.min(west, lng);
        east = Math.max(east, lng);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
      }
    }
    const { clientHeight: height, clientWidth: width } = this.canvas().nativeElement;
    if (!height || !width) return;
    this.map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: {
          top: Math.min(160, height * 0.22),
          bottom: Math.min(414, height * 0.49),
          left: Math.min(64, width * 0.17),
          right: Math.min(64, width * 0.17),
        },
        maxZoom: 16.5,
        duration: 0,
      },
    );
  }

  private drawRoute(coordinates: readonly [number, number][] | null): void {
    if (!this.map || !this.map.getSource('community-areas')) return;
    let source = this.map.getSource<GeoJSONSource>('walking-route');
    if (!source && coordinates) {
      this.map.addSource('walking-route', {
        type: 'geojson',
        attribution: 'Itinéraire : IGN / BD TOPO',
        data: { type: 'FeatureCollection', features: [] },
      });
      const css = getComputedStyle(this.canvas().nativeElement);
      const color = css.getPropertyValue('--map-route').trim();
      const core = css.getPropertyValue('--map-route-core').trim();
      this.map.addLayer({
        id: 'walking-route-halo',
        type: 'line',
        source: 'walking-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': 20, 'line-opacity': 0.16, 'line-blur': 9 },
      });
      this.map.addLayer({
        id: 'walking-route-glow',
        type: 'line',
        source: 'walking-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': 10, 'line-opacity': 0.4, 'line-blur': 3 },
      });
      this.map.addLayer({
        id: 'walking-route-line',
        type: 'line',
        source: 'walking-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': 6 },
      });
      this.map.addLayer({
        id: 'walking-route-core',
        type: 'line',
        source: 'walking-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': core, 'line-width': 1.5, 'line-opacity': 0.8, 'line-blur': 0.5 },
      });
      source = this.map.getSource<GeoJSONSource>('walking-route');
    }
    source?.setData({
      type: 'FeatureCollection',
      features: coordinates
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: coordinates.map((point) => [...point]) },
            },
          ]
        : [],
    });
    if (!coordinates) {
      if (this.fittedRoute) {
        this.destination?.remove();
        this.destination = undefined;
      }
      this.fittedRoute = null;
      this.followingUser = false;
      return;
    }
    if (coordinates === this.fittedRoute) return;
    this.fittedRoute = coordinates;
    this.suspend();
    this.destination?.remove();
    const last = coordinates[coordinates.length - 1];
    this.destination = this.createMarker(
      { lng: last[0], lat: last[1], label: 'Arrivée du trajet à pied' },
      'destination',
    ).addTo(this.map);
    let west = Infinity,
      east = -Infinity,
      south = Infinity,
      north = -Infinity;
    for (const [lng, lat] of coordinates) {
      west = Math.min(west, lng);
      east = Math.max(east, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
    const height = this.canvas().nativeElement.clientHeight;
    this.map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: {
          top: Math.min(150, height * 0.2),
          bottom: Math.min(370, height * 0.45),
          left: 40,
          right: 75,
        },
        maxZoom: 16.5,
        duration: 0,
      },
    );
  }

  private drawTravelled(coordinates: readonly [number, number][] | null): void {
    if (!this.map || !this.map.getSource('community-areas')) return;
    if (!this.map.getSource('travelled-route')) {
      this.map.addSource('travelled-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      this.map.addLayer({
        id: 'travelled-route-line',
        type: 'line',
        source: 'travelled-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': this.palette!.text,
          'line-width': 3,
          'line-opacity': 0.65,
          'line-dasharray': [1, 2],
        },
      });
    }
    this.map.moveLayer('travelled-route-line');
    this.map.getSource<GeoJSONSource>('travelled-route')?.setData({
      type: 'FeatureCollection',
      features:
        coordinates && coordinates.length > 1
          ? [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: coordinates.map((p) => [...p]) },
              },
            ]
          : [],
    });
  }

  locateOnArrival(): void {
    if (this.destroyed || this.unsupported()) return;
    if (!this.map) {
      this.locateWhenReady = true;
      return;
    }
    this.locate();
  }

  locate(): void {
    if (this.locating()) return;
    if (!window.isSecureContext) {
      this.status.emit(
        'Pour utiliser votre position sur ce téléphone, ouvrez l’application en HTTPS.',
      );
      return;
    }
    if (!this.map) {
      this.status.emit('La carte n’est pas encore disponible. Réessayez après son chargement.');
      return;
    }
    if (!navigator.geolocation) {
      this.status.emit('La localisation est indisponible sur ce navigateur.');
      return;
    }
    const request = ++this.locationRequest;
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (this.destroyed || request !== this.locationRequest || !this.map) return;
        this.locating.set(false);
        this.position?.remove();
        this.position = this.createMarker(
          {
            lat: coords.latitude,
            lng: coords.longitude,
            label: `Votre position (précision : environ ${Math.round(coords.accuracy)} m)`,
          },
          'position',
        ).addTo(this.map);
        this.map.jumpTo({ center: [coords.longitude, coords.latitude], zoom: 16 });
      },
      (error) => {
        if (this.destroyed || request !== this.locationRequest) return;
        this.locating.set(false);
        this.status.emit(
          error.code === 1
            ? 'Accès à la position refusé. Vous pouvez rechercher un lieu.'
            : 'Position introuvable. Réessayez ou recherchez un lieu.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.initFrame);
    this.suspend();
    this.resize?.disconnect();
    for (const marker of this.sharedRouteMarkers) marker.remove();
    for (const marker of this.reportMarkers) marker.remove();
    this.map?.remove();
  }

  private drawReports(reports: readonly MapReport[]): void {
    for (const marker of this.reportMarkers) marker.remove();
    this.reportMarkers.length = 0;
    if (!this.map) return;
    for (const report of reports) {
      const marker = this.createMarker(
        { ...report.location, label: `${report.category} · position approximative signalée` },
        'report',
      );
      marker.getElement().textContent = '!';
      this.reportMarkers.push(marker.addTo(this.map));
    }
  }

  private drawLayers(
    points: readonly MapPoint[],
    areas: readonly MapArea[],
    layers: MapLayers,
  ): void {
    if (!this.map) return;
    const visible = points.filter((point) =>
      point.kind === 'favorite' ? layers.favorites : layers.partners,
    );
    // Les lieux sûrs suivent la carte en direct : on ne recrée que les marqueurs qui changent,
    // pour ne pas refermer la bulle ouverte à chaque déplacement.
    const wanted = new Map(visible.map((point) => [point.id, point]));
    for (const [id, marker] of this.markers) {
      if (wanted.has(id)) continue;
      marker.remove();
      this.markers.delete(id);
    }
    for (const point of visible) {
      const existing = this.markers.get(point.id);
      if (existing) {
        existing.setLngLat([point.lng, point.lat]);
        existing.getPopup()?.setText(point.label);
        existing.getElement().setAttribute('aria-label', point.label);
        continue;
      }
      const marker = this.createMarker(point, point.kind);
      if (point.kind === 'police' || point.kind === 'angela') {
        const icon = document.createElement('span');
        icon.className = 'material-symbols-outlined';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = point.kind === 'police' ? 'local_police' : 'favorite';
        marker.getElement().append(icon);
      }
      marker.addTo(this.map);
      this.markers.set(point.id, marker);
      if (this.selectedFavorite === point.id) marker.togglePopup();
    }
    const source = this.map.getSource<GeoJSONSource>('community-areas');
    source?.setData({
      type: 'FeatureCollection',
      features: layers.areas
        ? areas
            .filter((area) => area.coordinates.length >= 3)
            .map((area) => {
              const ring = area.coordinates.map(([lat, lng]) => [lng, lat]);
              if (
                ring[0][0] !== ring[ring.length - 1][0] ||
                ring[0][1] !== ring[ring.length - 1][1]
              )
                ring.push([...ring[0]]);
              return {
                type: 'Feature',
                properties: { label: area.label, level: area.level },
                geometry: { type: 'Polygon', coordinates: [ring] },
              };
            })
        : [],
    });
  }

  private addAreaLayers(): void {
    if (!this.map || this.map.getSource('community-areas')) return;
    const css = getComputedStyle(this.canvas().nativeElement);
    this.map.addSource('community-areas', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    this.map.addLayer(
      {
        id: 'community-areas-fill',
        type: 'fill',
        source: 'community-areas',
        paint: {
          'fill-color': [
            'match',
            ['get', 'level'],
            'warning',
            css.getPropertyValue('--map-warning').trim(),
            css.getPropertyValue('--map-attention').trim(),
          ],
          'fill-opacity': 0.22,
        },
      },
      'street-names',
    );
  }

  private createMarker(location: MapLocation, kind: string): Marker {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `kms-map-marker kms-map-marker--${kind}`;
    element.setAttribute('aria-label', location.label);
    element.title = location.label;
    const popup = new Popup({ offset: 18, closeButton: false, maxWidth: '220px' }).setText(
      location.label,
    );
    return new Marker({ element }).setLngLat([location.lng, location.lat]).setPopup(popup);
  }
}
