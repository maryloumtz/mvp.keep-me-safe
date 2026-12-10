import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeReturnTo, smsLink, normalizePhone, validCoordinate } from './support-helpers.ts';

test('report return preserves a journey and rejects external or unrelated routes', () => {
  assert.equal(safeReturnTo('/navigation/demo-123'), '/navigation/demo-123');
  for (const value of [
    '//evil.test',
    'https://evil.test',
    '/login',
    '/navigation/../account',
    '/navigation/id?next=https://evil.test',
  ]) {
    assert.equal(safeReturnTo(value), '/home');
  }
});
test('SMS composes only validated recipients and encodes personal text', () => {
  assert.equal(normalizePhone('+33 6 12 34 56 78'), '+33612345678');
  assert.throws(() => normalizePhone('123?body=malicious'));
  assert.throws(() => normalizePhone('12'));
  assert.equal(
    smsLink(['+33612345678'], 'Bien arrivé & merci\n— KeepMeSafe', false),
    'sms:+33612345678?body=Bien%20arriv%C3%A9%20%26%20merci%0A%E2%80%94%20KeepMeSafe',
  );
  assert.match(smsLink(['+33612345678'], 'Bonjour', true), /&body=Bonjour$/);
});
test('location rejects malformed and out of bounds coordinates', () => {
  assert.equal(validCoordinate({ lat: 48.8, lng: 2.3 }), true);
  for (const point of [
    { lat: NaN, lng: 2 },
    { lat: 91, lng: 2 },
    { lat: 48, lng: 181 },
  ])
    assert.equal(validCoordinate(point), false);
});
