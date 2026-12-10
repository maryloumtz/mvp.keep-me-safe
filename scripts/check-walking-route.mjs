import assert from 'node:assert/strict';
import {
  parseWalkingRoute,
  routeProgress,
  requestWalkingRoute,
} from '../frontend/src/app/features/routes/data/walking-route.ts';

const start = { lng: 2, lat: 48 };
const end = { lng: 2.002, lat: 48 };
const response = {
  profile: 'pedestrian',
  distanceUnit: 'meter',
  timeUnit: 'second',
  distance: 150,
  duration: 120,
  geometry: {
    type: 'LineString',
    coordinates: [
      [2, 48],
      [2.001, 48],
      [2.002, 48],
    ],
  },
};
const route = parseWalkingRoute(response, start, end);
assert.equal(route.distance, 150);
assert.equal(route.duration, 120);
for (const invalid of [
  null,
  {},
  { ...response, profile: 'car' },
  { ...response, duration: -1 },
  { ...response, distanceUnit: 'kilometer' },
  {
    ...response,
    geometry: {
      type: 'LineString',
      coordinates: [
        [2, 48],
        [Infinity, 48],
      ],
    },
  },
]) {
  assert.throws(() => parseWalkingRoute(invalid, start, end));
}
assert.throws(() => parseWalkingRoute(response, { lng: 3, lat: 48 }, end), /éloigné/);
assert.throws(() => parseWalkingRoute(response, start, { lng: 2.002, lat: 48.003 }), /éloigné/);
// Adresse à ~33 m du réseau piéton : acceptée, raccordée au point réel et comptée.
const offset = { lng: 2.002, lat: 48.0003 };
const connected = parseWalkingRoute(response, start, offset);
assert.deepEqual(connected.coordinates.at(-1), [offset.lng, offset.lat]);
assert.equal(connected.coordinates.length, 4);
assert.ok(connected.distance > 180 && connected.distance < 186);
assert.ok(connected.duration > 145 && connected.duration < 149);
const halfway = routeProgress(route, { lng: 2.001, lat: 48, accuracy: 10 });
assert.ok(Math.abs(halfway.remainingDistance - 75) < 1);
assert.equal(halfway.arrived, false);
assert.equal(routeProgress(route, { ...end, accuracy: 10 }).arrived, true);
assert.equal(routeProgress(route, { ...end, accuracy: 120 }).arrived, false);
assert.equal(routeProgress(route, { lng: 2.001, lat: 48.002, accuracy: 10 }).offRoute, true);
assert.equal(routeProgress(route, { lng: 2.001, lat: 48.002, accuracy: 120 }).offRoute, false);
let calls = 0;
const fetcher = async (url) => {
  calls++;
  const params = new URL(url).searchParams;
  assert.equal(params.get('profile'), 'pedestrian');
  assert.equal(params.get('distanceUnit'), 'meter');
  assert.equal(params.get('timeUnit'), 'second');
  return new Response(JSON.stringify(response));
};
assert.equal(
  (await requestWalkingRoute(start, end, new AbortController().signal, fetcher)).distance,
  150,
);
await assert.rejects(
  requestWalkingRoute({ lng: NaN, lat: 48 }, end, new AbortController().signal, fetcher),
);
assert.equal(calls, 1);
const cancelled = new AbortController();
cancelled.abort();
await assert.rejects(requestWalkingRoute(start, end, cancelled.signal, fetcher));
assert.equal(calls, 1);
await assert.rejects(
  requestWalkingRoute(
    start,
    end,
    new AbortController().signal,
    async () => new Response('', { status: 503 }),
  ),
);
console.log(
  'OK contrat IGN piéton, validation, progression, arrivée précise, hors tracé, annulation et panne API',
);
