import { parseProviderRoute, MvpRouting } from './mvp.routing.js';
const start = { lng: 2.301, lat: 48.801 };
const end = { lng: 2.31, lat: 48.81 };
const provider = {
  profile: 'pedestrian',
  distanceUnit: 'meter',
  timeUnit: 'second',
  distance: 1333,
  duration: 966,
  geometry: {
    type: 'LineString',
    coordinates: [
      [2.301, 48.801],
      [2.305, 48.806],
      [2.31, 48.81],
    ],
  },
};
afterEach(() => vi.restoreAllMocks());
it('preserves provider walking geometry and metrics without fabricating a connector', () => {
  expect(parseProviderRoute(provider, start, end)).toEqual({
    coordinates: [
      [2.301, 48.801],
      [2.305, 48.806],
      [2.31, 48.81],
    ],
    distance: 1333,
    duration: 966,
    destination: end,
  });
});
it('rejects wrong units, vehicle routes, bad geometry, and distant snapped endpoints', () => {
  for (const body of [
    { ...provider, profile: 'car' },
    { ...provider, distanceUnit: 'kilometer' },
    {
      ...provider,
      geometry: {
        type: 'LineString',
        coordinates: [
          [2.2, 48.7],
          [2.31, 48.81],
        ],
      },
    },
    {
      ...provider,
      geometry: {
        type: 'LineString',
        coordinates: [
          [2.301, 48.801],
          [2.2, 48.7],
        ],
      },
    },
    { ...provider, distance: -1 },
  ])
    expect(() => parseProviderRoute(body, start, end)).toThrow();
});
it('returns an explicit unavailable error when routing fails rather than an invented path', async () => {
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  await expect(new MvpRouting().walking(start, end)).rejects.toThrow(
    'point de rencontre actuel est conservé',
  );
});
it('validates provider responses even when HTTP succeeds', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ ...provider, profile: 'car' }), { status: 200 }),
  );
  await expect(new MvpRouting().walking(start, end)).rejects.toThrow(
    'point de rencontre actuel est conservé',
  );
});
