import { Injectable } from '@angular/core';

export type SafePlaceKind = 'police' | 'gendarmerie' | 'angela';
interface RawPlace {
  k: SafePlaceKind;
  y: number;
  x: number;
  n: string;
  a: string;
  p?: string;
  h?: number;
  c?: string;
}
interface SafePlacesFile {
  updatedAt: string;
  sources: string[];
  schedules: string[];
  places: RawPlace[];
}
export interface SafePlace {
  kind: SafePlaceKind;
  lat: number;
  lng: number;
  name: string;
  address: string;
  phone?: string;
  /** « 24/7 », ou 7 jours du lundi au dimanche (« 08:00-12:00,14:00-18:00 », vide = fermé). */
  hours?: '24/7' | string[];
  category?: string;
  distance: number;
}
export interface Opening {
  open: boolean | null;
  label: string;
}

/** Rayons de recherche : un lieu Angela n'est utile qu'à pied ; une brigade peut être plus loin. */
const RADIUS: Record<SafePlaceKind, number> = {
  police: 15000,
  gendarmerie: 15000,
  angela: 3000,
};

/** Distance à vol d'oiseau en mètres (haversine). */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
}

/** Durée à pied indicative : vol d'oiseau majoré de 30 % pour le réseau, à 4,5 km/h. */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.round((meters * 1.3) / 75));
}

const toMinutes = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

/** État d'ouverture à l'instant donné, d'après les horaires publiés (jours fériés non pris en compte). */
export function opening(place: SafePlace, now = new Date()): Opening {
  if (place.hours === '24/7') return { open: true, label: 'Ouvert 24h/24' };
  if (!place.hours) return { open: null, label: '' };
  const day = (now.getDay() + 6) % 7;
  const minutes = now.getHours() * 60 + now.getMinutes();
  for (const range of place.hours[day].split(',').filter(Boolean)) {
    const [start, end] = range.split('-').map(toMinutes);
    if (minutes >= start && minutes < end)
      return { open: true, label: `Ouvert · ferme à ${range.split('-')[1].replace(':', 'h')}` };
  }
  for (let offset = 0; offset < 7; offset++) {
    const next = place.hours[(day + offset) % 7]
      .split(',')
      .filter(Boolean)
      .map((range) => range.split('-')[0])
      .find((start) => offset > 0 || toMinutes(start) > minutes);
    if (next) {
      const when =
        offset === 0
          ? 'aujourd’hui'
          : offset === 1
            ? 'demain'
            : ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][
                (day + offset) % 7
              ];
      return { open: false, label: `Fermé · ouvre ${when} à ${next.replace(':', 'h')}` };
    }
  }
  return { open: false, label: 'Fermé' };
}

/**
 * Lieux sûrs issus de données publiques (ministère de l'Intérieur, collectivités « Demandez Angela »).
 * Le fichier est servi avec l'application et la recherche se fait sur l'appareil : la position
 * n'est envoyée à aucun service.
 */
@Injectable({ providedIn: 'root' })
export class SafePlacesService {
  private data?: Promise<SafePlacesFile>;

  async nearby(
    position: { lat: number; lng: number },
    kind: SafePlaceKind,
    limit = 5,
  ): Promise<SafePlace[]> {
    const data = await this.load();
    const places: SafePlace[] = [];
    for (const item of data.places) {
      if (item.k !== kind) continue;
      // Pré-filtre grossier (≈ 0,2° ≈ 20 km) avant le calcul exact.
      if (Math.abs(item.y - position.lat) > 0.2 || Math.abs(item.x - position.lng) > 0.3) continue;
      const distance = distanceMeters(position, { lat: item.y, lng: item.x });
      if (distance > RADIUS[kind]) continue;
      places.push(this.toPlace(data, item, distance));
    }
    return places.sort((a, b) => a.distance - b.distance).slice(0, limit);
  }

  /** Lieux sûrs de la zone affichée, les plus proches du centre d'abord (affichage en direct sur la carte). */
  async inView(
    view: { west: number; south: number; east: number; north: number },
    limit = 60,
  ): Promise<SafePlace[]> {
    const data = await this.load();
    const center = { lat: (view.south + view.north) / 2, lng: (view.west + view.east) / 2 };
    const places: SafePlace[] = [];
    for (const item of data.places) {
      if (item.y < view.south || item.y > view.north || item.x < view.west || item.x > view.east)
        continue;
      places.push(this.toPlace(data, item, distanceMeters(center, { lat: item.y, lng: item.x })));
    }
    return places.sort((a, b) => a.distance - b.distance).slice(0, limit);
  }

  private toPlace(data: SafePlacesFile, item: RawPlace, distance: number): SafePlace {
    const schedule = item.h === undefined ? undefined : data.schedules[item.h];
    return {
      kind: item.k,
      lat: item.y,
      lng: item.x,
      name: item.n,
      address: item.a,
      phone: item.p,
      hours:
        schedule === undefined ? undefined : schedule === '24/7' ? '24/7' : schedule.split('|'),
      category: item.c,
      distance,
    };
  }

  async sources(): Promise<{ updatedAt: string; sources: string[] }> {
    const { updatedAt, sources } = await this.load();
    return { updatedAt, sources };
  }

  private load(): Promise<SafePlacesFile> {
    this.data ??= fetch(new URL('data/safe-places.json', document.baseURI), { credentials: 'omit' })
      .then((response) => {
        if (!response.ok) throw new Error('Lieux sûrs indisponibles.');
        return response.json() as Promise<SafePlacesFile>;
      })
      .catch((error: unknown) => {
        this.data = undefined;
        throw error;
      });
    return this.data;
  }
}
