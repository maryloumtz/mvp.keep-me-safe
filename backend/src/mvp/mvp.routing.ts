import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Coordinate, Path } from './mvp.types.js';
import { object, path } from './mvp.validation.js';

function distance(a: Coordinate, b: Coordinate): number {
  const radians = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * radians) / 2) ** 2 +
    Math.cos(a.lat * radians) *
      Math.cos(b.lat * radians) *
      Math.sin(((b.lng - a.lng) * radians) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
export function parseProviderRoute(data: unknown, start: Coordinate, end: Coordinate): Path {
  const result = object(data);
  const geometry = object(result.geometry);
  if (
    result.profile !== 'pedestrian' ||
    result.distanceUnit !== 'meter' ||
    result.timeUnit !== 'second' ||
    geometry.type !== 'LineString'
  )
    throw new Error('Invalid pedestrian route metadata');
  const route = path({
    coordinates: geometry.coordinates,
    distance: result.distance,
    duration: result.duration,
    destination: end,
  })!;
  const first = route.coordinates[0];
  const last = route.coordinates[route.coordinates.length - 1];
  // IGN snaps endpoints to the pedestrian network; address points often sit tens of metres away.
  const startGap = distance(start, { lng: first[0], lat: first[1] });
  const endGap = distance(end, { lng: last[0], lat: last[1] });
  if (startGap > MAX_ENDPOINT_GAP || endGap > MAX_ENDPOINT_GAP)
    throw new Error('Route endpoints too distant');
  const pace = route.distance > 0 ? route.duration / route.distance : 1 / WALKING_SPEED;
  const coordinates = [...route.coordinates];
  if (startGap > 1) coordinates.unshift([start.lng, start.lat]);
  if (endGap > 1) coordinates.push([end.lng, end.lat]);
  return {
    ...route,
    coordinates,
    distance: route.distance + startGap + endGap,
    duration: route.duration + (startGap + endGap) * pace,
  };
}
const MAX_ENDPOINT_GAP = 200;
const WALKING_SPEED = 1.2;
@Injectable()
export class MvpRouting {
  async walking(start: Coordinate, end: Coordinate): Promise<Path> {
    const url = new URL('https://data.geopf.fr/navigation/itineraire');
    url.search = new URLSearchParams({
      resource: 'bdtopo-osrm',
      start: `${start.lng.toFixed(6)},${start.lat.toFixed(6)}`,
      end: `${end.lng.toFixed(6)},${end.lat.toFixed(6)}`,
      profile: 'pedestrian',
      optimization: 'shortest',
      geometryFormat: 'geojson',
      getSteps: 'false',
      distanceUnit: 'meter',
      timeUnit: 'second',
      crs: 'EPSG:4326',
    }).toString();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' });
      if (!response.ok) throw new Error('Provider unavailable');
      return parseProviderRoute(await response.json(), start, end);
    } catch {
      throw new ServiceUnavailableException(
        'Le nouveau trajet piéton n’a pas pu être calculé. Le point de rencontre actuel est conservé. Réessaie plus tard.',
      );
    }
  }
}
