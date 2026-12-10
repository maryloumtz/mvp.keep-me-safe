import { Injectable } from '@angular/core';
import { MAP_CONFIG } from '../../../shared/maps/map.config';
import { MapLocation } from '../../../shared/maps/map.types';

type Properties = Record<string, unknown>;
interface Feature {
  geometry?: { coordinates?: unknown };
  properties?: Properties;
}

/** Texte d'une propriété : IGN renvoie parfois des listes (ex. nom d'un point d'intérêt). */
function text(value: unknown): string {
  if (Array.isArray(value)) return text(value[0]);
  return typeof value === 'string' ? value.trim() : '';
}

function coordinates(feature: Feature): { lng: number; lat: number } | null {
  const point = feature.geometry?.coordinates;
  if (!Array.isArray(point) || point.length < 2) return null;
  const [lng, lat] = point;
  if (
    typeof lat !== 'number' ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    typeof lng !== 'number' ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180
  )
    return null;
  return { lng, lat };
}

function features(data: unknown): Feature[] {
  if (!data || typeof data !== 'object' || !('features' in data) || !Array.isArray(data.features))
    throw new Error('Réponse invalide');
  return data.features.filter(
    (item): item is Feature => !!item && typeof item === 'object' && 'properties' in item,
  );
}

function join(...parts: string[]): string {
  return [...new Set(parts.filter(Boolean))].join(', ');
}
function spaced(...parts: string[]): string {
  return parts.filter(Boolean).join(' ');
}

/** Distance approximative en mètres, suffisante pour repérer les doublons. */
function meters(a: MapLocation, b: MapLocation): number {
  const x = (b.lng - a.lng) * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot(x, b.lat - a.lat) * 111320;
}

// Clés OpenStreetMap déjà couvertes par les adresses IGN (villes, rues, limites…).
const NOT_A_PLACE = new Set(['place', 'highway', 'boundary', 'landuse', 'natural', 'waterway']);

@Injectable({ providedIn: 'root' })
export class PlaceSearchService {
  private readonly cache = new Map<string, MapLocation[]>();
  private nextRequest = 0;

  /**
   * Recherche explicite : adresses de la Géoplateforme IGN et lieux nommés (commerces, salles,
   * restaurants…) d'OpenStreetMap via Nominatim, limités à la France. Les deux sources sont interrogées en parallèle ;
   * une seule suffit à répondre. Résultats en cache mémoire uniquement.
   */
  async search(query: string, signal: AbortSignal): Promise<MapLocation[]> {
    const key = query.trim().toLocaleLowerCase('fr');
    const cached = this.cache.get(key);
    if (cached) return cached;
    const scheduled = Math.max(Date.now(), this.nextRequest);
    this.nextRequest = scheduled + 1100;
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, scheduled - Date.now())));
    signal.throwIfAborted();

    const [places, addresses] = await Promise.allSettled([
      this.searchPlaces(query, signal),
      this.searchAddresses(query, signal),
    ]);
    signal.throwIfAborted();
    if (places.status === 'rejected' && addresses.status === 'rejected')
      throw new Error('Recherche indisponible');

    // Lieux nommés d'abord (ce que l'on tape le plus souvent), puis adresses sans doublon proche.
    // Si un lieu correspond, seules les adresses IGN assez pertinentes restent (moins de bruit).
    const named = places.status === 'fulfilled' ? places.value.slice(0, 4) : [];
    const relevant = (addresses.status === 'fulfilled' ? addresses.value : [])
      .filter((address) => !named.length || address.score >= 0.6)
      .map(({ lng, lat, label }) => ({ lng, lat, label }));
    const locations: MapLocation[] = [];
    for (const location of [...named, ...relevant]) {
      const duplicate = locations.some(
        (known) =>
          meters(known, location) < 40 ||
          known.label.toLocaleLowerCase('fr') === location.label.toLocaleLowerCase('fr'),
      );
      if (!duplicate) locations.push(location);
      if (locations.length === 7) break;
    }
    if (this.cache.size >= 50) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, locations);
    return locations;
  }

  private async searchAddresses(
    query: string,
    signal: AbortSignal,
  ): Promise<(MapLocation & { score: number })[]> {
    const url = new URL(MAP_CONFIG.searchUrl);
    url.search = new URLSearchParams({
      q: query.trim(),
      limit: '5',
      index: 'address,poi',
    }).toString();
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    });
    if (!response.ok) throw new Error('Recherche indisponible');
    const locations: (MapLocation & { score: number })[] = [];
    for (const item of features(await response.json())) {
      const point = coordinates(item);
      const properties = item.properties ?? {};
      if (!point) continue;
      const label =
        text(properties['label']) ||
        join(
          text(properties['name']),
          spaced(text(properties['housenumber']), text(properties['street'])),
          spaced(text(properties['postcode']), text(properties['city'])),
        );
      const score = typeof properties['score'] === 'number' ? properties['score'] : 0;
      if (label) locations.push({ ...point, label, score });
    }
    return locations;
  }

  private async searchPlaces(query: string, signal: AbortSignal): Promise<MapLocation[]> {
    const url = new URL(MAP_CONFIG.placesUrl);
    url.search = new URLSearchParams({
      q: query.trim(),
      format: 'jsonv2',
      addressdetails: '1',
      limit: '6',
      countrycodes: 'fr',
      'accept-language': 'fr',
    }).toString();
    // Pas de credentials ; l'origine reste transmise pour identifier l'application (règles Nominatim).
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      credentials: 'omit',
    });
    if (!response.ok) throw new Error('Recherche de lieux indisponible');
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Réponse invalide');
    const locations: MapLocation[] = [];
    for (const item of data as Record<string, unknown>[]) {
      const lat = Number(item?.['lat']);
      const lng = Number(item?.['lon']);
      const name = text(item?.['name']);
      if (!name || NOT_A_PLACE.has(text(item['category']))) continue;
      if (
        !Number.isFinite(lat) ||
        Math.abs(lat) > 90 ||
        !Number.isFinite(lng) ||
        Math.abs(lng) > 180
      )
        continue;
      const address = (item['address'] ?? {}) as Record<string, unknown>;
      const street = spaced(text(address['house_number']), text(address['road']));
      const city = spaced(
        text(address['postcode']),
        text(address['city']) || text(address['town']) || text(address['village']),
      );
      locations.push({ lng, lat, label: join(name, street, city) });
    }
    return locations;
  }
}
