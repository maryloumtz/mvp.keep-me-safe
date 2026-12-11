import { MapLocation } from '../../../shared/maps/map.types';
export type FavoriteKey = 'home' | 'school' | 'work';
export type FavoritePlaces = Partial<Record<FavoriteKey, MapLocation>>;
export const FAVORITES_KEY = 'keepmesafe.favorite-places.v1';
/** Clé utilisée avant le renommage du projet : relue une fois pour ne pas perdre les favoris. */
const LEGACY_FAVORITES_KEY = 'takemesafe.favorite-places.v1';

export function readFavorites(): FavoritePlaces {
  try {
    const legacy = localStorage.getItem(LEGACY_FAVORITES_KEY);
    if (legacy !== null) {
      if (localStorage.getItem(FAVORITES_KEY) === null) localStorage.setItem(FAVORITES_KEY, legacy);
      localStorage.removeItem(LEGACY_FAVORITES_KEY);
    }
    const data: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '{}');
    if (!data || typeof data !== 'object') return {};
    const result: FavoritePlaces = {};
    for (const key of ['home', 'school', 'work'] as const) {
      const item: unknown = (data as Record<string, unknown>)[key];
      if (!item || typeof item !== 'object') continue;
      const place = item as Record<string, unknown>;
      if (
        typeof place['lat'] === 'number' &&
        Number.isFinite(place['lat']) &&
        Math.abs(place['lat']) <= 90 &&
        typeof place['lng'] === 'number' &&
        Number.isFinite(place['lng']) &&
        Math.abs(place['lng']) <= 180 &&
        typeof place['label'] === 'string'
      ) {
        result[key] = { lat: place['lat'], lng: place['lng'], label: place['label'].slice(0, 500) };
      }
    }
    return result;
  } catch {
    return {};
  }
}
