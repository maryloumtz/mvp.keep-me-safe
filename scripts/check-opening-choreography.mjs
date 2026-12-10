import { build } from '../frontend/node_modules/esbuild/lib/main.js';
import assert from 'node:assert/strict';
const result = await build({
  entryPoints: [
    'frontend/src/app/shared/components/branding/opening-scene/opening-choreography.ts',
  ],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});
const { OPENING, frameAt, trimTrail } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64')
);
const viewport = { width: 390, height: 844, logo: { left: 55, top: 350, width: 280, height: 144 } };
assert.equal(frameAt(200, viewport).phase, 'calm');
assert.equal(frameAt(200, viewport).point, null);
assert.equal(frameAt(200, viewport).logoOpacity, 0);
const outboundEnd = OPENING.calm + OPENING.outbound;
assert.ok(frameAt(outboundEnd - 1, viewport).point.x > 390);
assert.ok(frameAt(outboundEnd - 1, viewport).logoOpacity > 0);
assert.equal(OPENING.turnAt - OPENING.logoFullAt, 1100);
assert.ok(OPENING.restAt <= 4500, 'Ouverture complète en moins de 4,5 secondes');
for (let t = OPENING.logoFullAt; t < OPENING.turnAt; t += 100) {
  assert.equal(frameAt(t, viewport).logoOpacity, 1);
  assert.equal(frameAt(t, viewport).point, null);
}
const { mascotAt, blockProgress } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64')
);
const target = { x: 280, y: 360 };
assert.ok(mascotAt(OPENING.walkAt, viewport, target).x > viewport.width);
assert.equal(mascotAt(OPENING.pullAt, viewport, target).turn, 180);
const beforePush = mascotAt(OPENING.pullAt, viewport, target);
const midPush = mascotAt(OPENING.pullAt + OPENING.pull / 2, viewport, target);
assert.ok(Math.abs(midPush.arm - beforePush.arm) > 20, 'Le bras pousse indépendamment');
assert.ok(Math.abs(midPush.x - beforePush.x) <= 8, 'Le corps reste en appui pendant le geste');
const profile = mascotAt(OPENING.turnAt + OPENING.turn / 2, viewport, target);
assert.ok(profile.bodyScale >= 0.8, 'Le demi-tour conserve un volume, sans effet de carte plate');
assert.equal(beforePush.front, 0, 'Les yeux sont entièrement cachés de dos');
const threeQuarter = mascotAt(OPENING.turnAt + OPENING.turn * 0.3, viewport, target);
assert.ok(threeQuarter.faceX > 3, 'Le visage suit le volume pendant le demi-tour');
assert.equal(profile.eyes, 0, 'Les yeux passent hors de vue au profil');
const landing = mascotAt(OPENING.settleAt + OPENING.settle * 0.88, viewport, target);
assert.ok(landing.stretch < 0.99, 'La réception amortit le poids du personnage');
assert.equal(landing.y, target.y, 'Les pieds restent sur le champ pendant la réception');
const swipe = frameAt(OPENING.pullAt + OPENING.pull / 2, viewport);
assert.ok(swipe.shift < 0);
assert.equal(swipe.loginShift, 0);
assert.equal(swipe.erase, 0);
assert.ok(blockProgress(OPENING.pullAt + 300, 0) > blockProgress(OPENING.pullAt + 300, 2));
assert.equal(blockProgress(OPENING.settleAt, 6), 1);
const settled = mascotAt(OPENING.restAt, viewport, target);
assert.equal(settled.turn, 360);
assert.equal(settled.arm, 0);
assert.equal(settled.front, 1);
assert.equal(settled.stretch, 1);
assert.equal(settled.blink, 1);
assert.ok(Math.abs(settled.faceX) < 0.001);
assert.equal(settled.x, target.x);
assert.equal(settled.y, target.y);
assert.equal(frameAt(OPENING.restAt, viewport).phase, 'rest');
const trail = trimTrail(
  [
    { x: 0, y: 0, time: 0 },
    { x: 40, y: 0, time: 20 },
    { x: 40, y: 60, time: 40 },
    { x: 80, y: 60, time: 60 },
  ],
  60,
);
let length = 0;
for (let i = 1; i < trail.length; i++)
  length += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
assert.ok(Math.abs(length - 80) < 0.001);
assert.equal(trimTrail(trail, 500).length, 0);
console.log(
  'OK lecture, entrée de la mascotte, dos pendant le geste, apparition progressive des blocs et pose au-dessus du champ',
);
