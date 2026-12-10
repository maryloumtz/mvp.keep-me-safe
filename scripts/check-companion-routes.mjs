import assert from 'node:assert/strict';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
const bundle = await build({
  entryPoints: ['frontend/src/app/features/routes/data/companion-routes.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});
const {
  splitCompanionRoute,
  createDemoOffers,
  validateDeparture,
  EMPTY_PREFERENCES,
  matchesPreferences,
  validatePreferences,
} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
);
const route = {
  coordinates: [
    [2, 48],
    [2.001, 48],
    [2.004, 48],
  ],
  distance: 300,
  duration: 240,
  destination: { lng: 2.004, lat: 48 },
};
const parts = splitCompanionRoute(route, 0.1, 0.9);
assert.deepEqual(parts.soloBefore.at(-1), parts.shared[0]);
assert.deepEqual(parts.shared.at(-1), parts.soloAfter[0]);
assert.deepEqual(parts.soloBefore[0], route.coordinates[0]);
assert.deepEqual(parts.soloAfter.at(-1), route.coordinates.at(-1));
assert.ok(Math.abs(parts.shared[0][0] - 2.0004) < 0.000001);
assert.ok(Math.abs(parts.shared.at(-1)[0] - 2.0036) < 0.000001);
assert.ok(parts.shared.some((p) => p[0] === 2.001));
assert.throws(() => splitCompanionRoute(route, 0.9, 0.1));
assert.throws(() =>
  splitCompanionRoute(
    {
      ...route,
      coordinates: [
        [2, 48],
        [2, 48],
      ],
    },
    0.1,
    0.9,
  ),
);
const offers = createDemoOffers(route);
assert.equal(offers.length, 2);
assert.equal(offers[0].id, 'alice');
assert.equal(offers[0].sharedPercent, 90);
assert.equal(offers[1].sharedPercent, 80);
assert.ok(
  Math.abs(
    offers[0].soloBeforeDistance +
      offers[0].sharedDistance +
      offers[0].soloAfterDistance -
      route.distance,
  ) < 0.000001,
);
const now = Date.now();
assert.equal(validateDeparture('now', '', now), now);
assert.throws(() => validateDeparture('later', '', now));
assert.throws(() => validateDeparture('later', '2000-01-01T10:00', now));
console.log('OK découpage par longueur, continuité, offres cohérentes et dates invalides');
const longOffers = createDemoOffers({ ...route, distance: 2000 });
assert.equal(
  matchesPreferences(longOffers[0], { ...EMPTY_PREFERENCES, maxBefore: 100, maxAfter: 100 }),
  true,
);
assert.equal(
  matchesPreferences(longOffers[1], { ...EMPTY_PREFERENCES, maxBefore: 100, maxAfter: 100 }),
  false,
);
assert.equal(
  matchesPreferences(offers[0], {
    ...EMPTY_PREFERENCES,
    identity: 'unverified',
    gender: 'woman',
    minAge: 24,
    maxAge: 24,
    minimumShare: 90,
  }),
  true,
);
assert.equal(matchesPreferences(offers[1], { ...EMPTY_PREFERENCES, identity: 'verified' }), false);
assert.equal(matchesPreferences(offers[0], { ...EMPTY_PREFERENCES, identity: 'unverified' }), true);
assert.equal(matchesPreferences(offers[1], { ...EMPTY_PREFERENCES, maxAge: 24 }), false);
assert.equal(matchesPreferences(offers[0], { ...EMPTY_PREFERENCES, gender: 'man' }), false);
assert.doesNotThrow(() => validatePreferences(EMPTY_PREFERENCES));
assert.throws(() => validatePreferences({ ...EMPTY_PREFERENCES, minAge: 30, maxAge: 20 }));
assert.throws(() => validatePreferences({ ...EMPTY_PREFERENCES, maxAfter: -1 }));
assert.throws(() => validatePreferences({ ...EMPTY_PREFERENCES, minimumShare: 101 }));
const morning = new Date(2030, 0, 1, 10, 0).getTime();
assert.equal(validateDeparture('later', '11:30', morning), new Date(2030, 0, 1, 11, 30).getTime());
assert.throws(() => validateDeparture('later', '09:30', morning));
console.log(
  'OK préférences facultatives, identité/âge/genre de chaque membre, limites de marche et heure simple',
);

const shifted = createDemoOffers(
  { ...route, distance: 1000 },
  { lng: 1.999, lat: 48 },
  { lng: 2.004, lat: 48 },
);
assert.ok(shifted[0].soloBeforeDistance > 100);
assert.equal(matchesPreferences(shifted[0], { ...EMPTY_PREFERENCES, maxBefore: 100 }), false);
console.log('OK écarts entre points demandés et extrémités du chemin inclus');

const changed = createDemoOffers(route, undefined, undefined, [
  {
    id: 'alice',
    name: 'Alice renommée',
    age: 31,
    avatar: '',
    verified: false,
    points: 4,
    completed: 2,
  },
]);
assert.equal(changed[0].name, 'Alice renommée');
assert.equal(changed[0].age, 31);
assert.equal(changed[0].points, 4);
assert.equal(matchesPreferences(changed[0], { ...EMPTY_PREFERENCES, maxAge: 30 }), false);
assert.equal(matchesPreferences(changed[0], { ...EMPTY_PREFERENCES, identity: 'verified' }), false);
assert.equal(createDemoOffers(route, undefined, undefined, []).length, 0);
console.log('OK profils publics courants, blocages, nom, compteurs et filtres cohérents');
