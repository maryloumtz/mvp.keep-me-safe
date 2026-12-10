export interface WalkingCoordinate {
  lng: number;
  lat: number;
}
export interface WalkingPosition extends WalkingCoordinate {
  accuracy: number;
}
export interface WalkingRoute {
  coordinates: [number, number][];
  distance: number;
  duration: number;
  destination: WalkingCoordinate;
}
export interface WalkingProgress {
  remainingDistance: number;
  remainingDuration: number;
  offRoute: boolean;
  arrived: boolean;
}

function validCoordinate(point: WalkingCoordinate): boolean {
  return (
    Number.isFinite(point.lng) &&
    Math.abs(point.lng) <= 180 &&
    Number.isFinite(point.lat) &&
    Math.abs(point.lat) <= 90
  );
}

const radians = Math.PI / 180;
export function distanceBetween(a: WalkingCoordinate, b: WalkingCoordinate): number {
  const h =
    Math.sin(((b.lat - a.lat) * radians) / 2) ** 2 +
    Math.cos(a.lat * radians) *
      Math.cos(b.lat * radians) *
      Math.sin(((b.lng - a.lng) * radians) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Réponse de trajet invalide.');
  return value as Record<string, unknown>;
}

export function parseWalkingRoute(
  data: unknown,
  start: WalkingCoordinate,
  end: WalkingCoordinate,
): WalkingRoute {
  if (!validCoordinate(start) || !validCoordinate(end)) throw new Error('Coordonnées invalides.');
  const result = record(data);
  const geometry = record(result['geometry']);
  const points = geometry['coordinates'];
  const distance = result['distance'];
  const duration = result['duration'];
  if (
    result['profile'] !== 'pedestrian' ||
    result['distanceUnit'] !== 'meter' ||
    result['timeUnit'] !== 'second' ||
    typeof distance !== 'number' ||
    !Number.isFinite(distance) ||
    distance < 0 ||
    typeof duration !== 'number' ||
    !Number.isFinite(duration) ||
    duration < 0 ||
    geometry['type'] !== 'LineString' ||
    !Array.isArray(points) ||
    points.length < 2 ||
    points.length > 100000
  ) {
    throw new Error('Réponse de trajet invalide.');
  }
  const coordinates: [number, number][] = points.map((point: unknown) => {
    if (
      !Array.isArray(point) ||
      point.length < 2 ||
      typeof point[0] !== 'number' ||
      typeof point[1] !== 'number' ||
      !validCoordinate({ lng: point[0], lat: point[1] })
    )
      throw new Error('Tracé invalide.');
    return [point[0], point[1]];
  });
  const first = coordinates[0];
  const last = coordinates[coordinates.length - 1];
  // IGN accroche départ et arrivée au réseau piéton : un point d'adresse (centre du
  // bâtiment, de la parcelle ou de la place) en est souvent à quelques dizaines de mètres.
  const startGap = distanceBetween(start, { lng: first[0], lat: first[1] });
  const endGap = distanceBetween(end, { lng: last[0], lat: last[1] });
  if (startGap > MAX_ENDPOINT_GAP || endGap > MAX_ENDPOINT_GAP) {
    throw new Error(
      'Le chemin piéton est trop éloigné du départ ou de la destination. Choisissez une adresse près de son entrée accessible.',
    );
  }
  // Raccord direct entre le réseau piéton et les points réels, compté dans la distance et la durée.
  const pace = distance > 0 ? duration / distance : 1 / WALKING_SPEED;
  if (startGap > 1) coordinates.unshift([start.lng, start.lat]);
  if (endGap > 1) coordinates.push([end.lng, end.lat]);
  return {
    coordinates,
    distance: distance + startGap + endGap,
    duration: duration + (startGap + endGap) * pace,
    destination: { ...end },
  };
}

/** Écart maximal, en mètres, entre un point demandé et le réseau piéton retenu par IGN. */
export const MAX_ENDPOINT_GAP = 200;
const WALKING_SPEED = 1.2;

// Aucun historique ni cache persistant de coordonnées. Envoi à IGN au calcul explicite seulement.
export async function requestWalkingRoute(
  start: WalkingCoordinate,
  end: WalkingCoordinate,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<WalkingRoute> {
  signal.throwIfAborted();
  if (!validCoordinate(start) || !validCoordinate(end)) throw new Error('Coordonnées invalides.');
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
  const response = await fetcher(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error('Calcul indisponible. Réessayez dans un instant.');
  const data: unknown = await response.json();
  signal.throwIfAborted();
  return parseWalkingRoute(data, start, end);
}

export function routeProgress(route: WalkingRoute, position: WalkingPosition): WalkingProgress {
  let total = 0;
  let progress = 0;
  let nearest = Infinity;
  const longitudeScale = Math.cos(position.lat * radians);
  for (let i = 1; i < route.coordinates.length; i++) {
    const [ax, ay] = route.coordinates[i - 1];
    const [bx, by] = route.coordinates[i];
    const dx = (bx - ax) * longitudeScale;
    const dy = by - ay;
    const denominator = dx * dx + dy * dy;
    const t = denominator
      ? Math.max(
          0,
          Math.min(
            1,
            ((position.lng - ax) * longitudeScale * dx + (position.lat - ay) * dy) / denominator,
          ),
        )
      : 0;
    const gap = distanceBetween(position, { lng: ax + (bx - ax) * t, lat: ay + (by - ay) * t });
    const length = distanceBetween({ lng: ax, lat: ay }, { lng: bx, lat: by });
    if (gap < nearest) {
      nearest = gap;
      progress = total + length * t;
    }
    total += length;
  }
  const ratio = total ? Math.max(0, 1 - progress / total) : 0;
  const reliable = Number.isFinite(position.accuracy) && position.accuracy >= 0;
  return {
    remainingDistance: route.distance * ratio,
    remainingDuration: route.duration * ratio,
    offRoute: reliable && position.accuracy <= 50 && nearest > 60,
    arrived:
      reliable &&
      position.accuracy <= 30 &&
      distanceBetween(position, route.destination) <= 25 &&
      total - progress <= 40,
  };
}
