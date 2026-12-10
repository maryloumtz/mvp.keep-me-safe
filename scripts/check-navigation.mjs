import assert from 'node:assert/strict';
import {
  navigationLeg,
  guidanceAt,
  sliceTravelled,
} from '../frontend/src/app/features/navigation/data/navigation-engine.ts';
const path = {
  coordinates: [
    [2, 48],
    [2.001, 48],
    [2.001, 48.001],
  ],
  distance: 185,
  duration: 150,
  destination: { lng: 2.001, lat: 48.001 },
};
const journey = { status: 'accepted', myBefore: path, myAfter: null, shared: path };
assert.equal(navigationLeg(journey, 'to_meeting'), path);
assert.equal(navigationLeg(journey, 'shared'), path);
assert.equal(navigationLeg(journey, 'solo'), null);
assert.equal(navigationLeg(journey, 'waiting'), null);
const first = guidanceAt(path, 0, 'meeting');
assert.match(first.text, /gauche/);
assert.equal(guidanceAt(path, 0, 'meeting').id, first.id);
assert.match(guidanceAt(path, 0.99, 'meeting').text, /arrives/);
assert.ok(sliceTravelled(path.coordinates, 0.5).length >= 2);
assert.deepEqual(sliceTravelled(path.coordinates, 0), []);
assert.deepEqual(sliceTravelled(path.coordinates, 1), path.coordinates);
console.log(
  'Navigation: 9 assertions passed (leg selection, guidance direction/dedup/arrival, traveled geometry).',
);

const { JourneyViewScope } =
  await import('../frontend/src/app/features/navigation/data/journey-view-scope.ts');
const scope = new JourneyViewScope();
assert.equal(scope.select('camille', 'journey-a'), true);
const camilleRequest = scope.capture();
assert.equal(scope.select('alice', 'journey-a'), true);
assert.equal(
  scope.accepts(camilleRequest),
  false,
  'Same revision with a new viewer must discard the previous private response',
);
const aliceRequest = scope.capture();
assert.equal(scope.select('alice', 'journey-b'), true);
assert.equal(
  scope.accepts(aliceRequest),
  false,
  'New journey with lower revision must not retain old journey data',
);
const currentRequest = scope.capture();
assert.equal(scope.select('alice', 'journey-b'), false);
assert.equal(scope.accepts(currentRequest), true);
assert.equal(scope.select('', 'journey-b'), true);
assert.equal(scope.accepts(currentRequest), false, 'Logout invalidates in-flight private data');
console.log('Journey view privacy: 9 identity/id/in-flight generation assertions passed.');
