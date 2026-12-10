import { MvpDomain, initialState } from './mvp.domain.js';
import type { Journey, Path, State } from './mvp.types.js';

const path: Path = {
  coordinates: [
    [2.3, 48.8],
    [2.31, 48.81],
  ],
  distance: 1400,
  duration: 900,
  destination: { lng: 2.31, lat: 48.81 },
};
const privatePath: Path = {
  ...path,
  coordinates: [
    [2.312345, 48.812345],
    [2.32, 48.82],
  ],
  destination: { lng: 2.32, lat: 48.82 },
};
let state: State;
let count = 0;
function as(user = 'camille') {
  return new MvpDomain(state, user);
}
function create(ids = ['alice']) {
  return as().createJourney({
    participantIds: ids,
    before: privatePath,
    shared: path,
    after: privatePath,
    departureAt: new Date().toISOString(),
    requestId: `create-${++count}`,
  });
}
function act(id: string, user: string, action: string, extra: Record<string, unknown> = {}) {
  return as(user).action(id, { action, requestId: `action-${++count}`, ...extra });
}
function start(j: Journey) {
  j.participants
    .filter((p) => p.profile.id !== 'camille')
    .forEach((p) => act(j.id, p.profile.id, 'accept'));
  j.participants.forEach((p) => {
    act(j.id, p.profile.id, 'start_meeting');
    act(j.id, p.profile.id, 'arrive_meeting');
  });
  j.participants.forEach((p) => act(j.id, p.profile.id, 'confirm_presence'));
  return act(j.id, 'camille', 'start_shared');
}
beforeEach(() => {
  state = initialState();
});
it('requires every invitee to accept and every participant to confirm voluntarily', () => {
  const j = create(['alice', 'noah']);
  expect(act(j.id, 'alice', 'accept').status).toBe('pending');
  expect(() => act(j.id, 'camille', 'start_meeting')).toThrow();
  expect(act(j.id, 'noah', 'accept').status).toBe('accepted');
  for (const id of ['camille', 'alice', 'noah']) {
    act(j.id, id, 'start_meeting');
    act(j.id, id, 'arrive_meeting');
  }
  act(j.id, 'camille', 'confirm_presence');
  act(j.id, 'alice', 'confirm_presence');
  expect(() => act(j.id, 'camille', 'start_shared')).toThrow();
  act(j.id, 'noah', 'confirm_presence');
  expect(act(j.id, 'noah', 'start_shared').participants.every((p) => p.stage === 'shared')).toBe(
    true,
  );
});
it('filters private paths and rejects nonparticipants', () => {
  const j = create();
  expect(as('alice').getJourney(j.id).myAfter).toBeNull();
  expect(as('camille').getJourney(j.id).myAfter?.destination).toEqual({ lng: 2.32, lat: 48.82 });
  expect(() => as('lou').getJourney(j.id)).toThrow();
  expect(() => act(j.id, 'lou', 'accept')).toThrow();
  expect(JSON.stringify(as('alice').getJourney(j.id))).not.toContain('2.312345');
});
it('keeps separation and final arrival independent and deduplicates launches', () => {
  const j = start(create());
  const rev = j.revision;
  const notices = state.notices.length;
  expect(act(j.id, 'alice', 'start_shared').revision).toBe(rev);
  expect(state.notices.length).toBe(notices);
  act(j.id, 'camille', 'arrive_separation');
  act(j.id, 'camille', 'start_solo');
  const final = act(j.id, 'camille', 'arrive_destination');
  expect(final.status).toBe('shared');
  expect(final.participants.find((p) => p.profile.id === 'alice')?.stage).toBe('shared');
  act(j.id, 'alice', 'arrive_separation');
  act(j.id, 'alice', 'start_solo');
  expect(act(j.id, 'alice', 'arrive_destination').status).toBe('completed');
});
it('prevents request-key reuse with another payload and duplicate creation', () => {
  const body = {
    participantIds: ['alice'],
    before: null,
    shared: path,
    after: null,
    departureAt: new Date().toISOString(),
    requestId: 'same',
  };
  const j = as().createJourney(body);
  expect(as().createJourney(body).id).toBe(j.id);
  expect(state.journeys).toHaveLength(1);
  expect(() => as().createJourney({ ...body, participantIds: ['noah'] })).toThrow();
});
it('prevents acceptance after expiry, unauthorized cancellation, and presence from GPS alone', () => {
  const j = create();
  expect(() => act(j.id, 'alice', 'cancel')).toThrow();
  state.journeys[0].expiresAt = new Date(Date.now() - 1000).toISOString();
  expect(as().getJourney(j.id).status).toBe('expired');
  expect(() => act(j.id, 'alice', 'accept')).toThrow();
});
it('supports unanimous meeting changes and solo continuation after interruption', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  as().action(
    j.id,
    { action: 'propose_meeting', point: { lng: 2.301, lat: 48.801 }, requestId: 'proposal' },
    {
      ...path,
      coordinates: [
        [2.301, 48.801],
        [2.31, 48.81],
      ],
    },
  );
  expect(as().getJourney(j.id).meeting.lng).toBe(2.3);
  act(j.id, 'alice', 'approve_meeting');
  expect(as().getJourney(j.id).meeting.lng).toBe(2.301);
  act(j.id, 'alice', 'leave');
  act(j.id, 'camille', 'leave');
  expect(act(j.id, 'camille', 'start_solo').participants[0].stage).toBe('solo');
});
it('restricts reviews and contact requests to real shared participation and handles blocks', () => {
  const j = create();
  expect(() =>
    as().createReview({
      journeyId: j.id,
      participantId: 'alice',
      stars: 5,
      comment: '',
      requestId: 'r',
    }),
  ).toThrow();
  start(j);
  act(j.id, 'camille', 'arrive_separation');
  act(j.id, 'camille', 'start_solo');
  act(j.id, 'camille', 'arrive_destination');
  const body = {
    journeyId: j.id,
    participantId: 'alice',
    stars: 5,
    comment: 'Merci',
    requestId: 'review',
  };
  as().createReview(body);
  expect(() => as().createReview({ ...body, requestId: 'review-again' })).toThrow();
  as('alice').block('camille');
  expect(() =>
    as().createContactRequest({
      journeyId: j.id,
      participantId: 'alice',
      message: 'Merci',
      requestId: 'c',
    }),
  ).toThrow();
});
it('keeps report comments and trusted contacts private, rounds map locations', () => {
  as().createReport({
    category: 'lighting',
    comment: 'Private incident',
    location: { lng: 2.312345, lat: 48.812345 },
    requestId: 'report',
  });
  expect(as('alice').listReports()).toEqual([]);
  expect(as('alice').mapReports()[0]).toEqual(
    expect.objectContaining({ location: { lng: 2.312, lat: 48.812 } }),
  );
  expect(JSON.stringify(as('alice').mapReports())).not.toContain('Private incident');
  const c = as().createTrustedContact({ name: 'Parent', phone: '+33612345678' });
  expect(as('alice').listTrustedContacts()).toEqual([]);
  expect(() => as('alice').deleteTrustedContact(c.id)).toThrow();
});
it('rejects invalid coordinates, too many participants, and self requests', () => {
  expect(() => create(['camille'])).toThrow();
  expect(() =>
    as().createReport({
      category: 'other',
      comment: '',
      location: { lng: 300, lat: 0 },
      requestId: 'x',
    }),
  ).toThrow();
  expect(() => create(['alice', 'noah', 'lou', 'alice'])).toThrow();
});
it('accepts only the caller private route and never infers physical arrival from a missing route', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  const aliceBefore = { ...privatePath, destination: j.meeting };
  const arrived = act(j.id, 'alice', 'start_meeting', { before: aliceBefore });
  expect(arrived.myBefore?.coordinates[0]).toEqual([2.312345, 48.812345]);
  expect(arrived.participants.find((p) => p.profile.id === 'alice')?.arrived).toBe(false);
  expect(as('camille').getJourney(j.id).myBefore?.destination).toEqual({ lng: 2.32, lat: 48.82 });
});
it('rejects a private meeting path ending at another destination', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  expect(() => act(j.id, 'alice', 'start_meeting', { before: privatePath })).toThrow();
});
it('never allows a left participant to restart a pending cancelled group or share again', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  act(j.id, 'alice', 'leave');
  expect(() => act(j.id, 'alice', 'start_shared')).toThrow();
  expect(
    act(j.id, 'alice', 'start_solo').participants.find((p) => p.profile.id === 'alice')?.stage,
  ).toBe('solo');
});
it('accepts the existing French reporting category with apostrophes', () => {
  const report = as().createReport({
    category: 'Manque d’éclairage',
    comment: '',
    location: { lng: 2.3, lat: 48.8 },
    requestId: 'french',
  });
  expect(report.category).toBe('Manque d’éclairage');
});
it('refuses a collective launch when either participant blocked the other after accepting', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  for (const id of ['camille', 'alice']) {
    act(j.id, id, 'start_meeting');
    act(j.id, id, 'arrive_meeting');
  }
  for (const id of ['camille', 'alice']) act(j.id, id, 'confirm_presence');
  as('alice').block('camille');
  expect(() => act(j.id, 'camille', 'start_shared')).toThrow();
});
it('never accepts a new meeting without a trusted recalculated shared route', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  expect(() =>
    act(j.id, 'camille', 'propose_meeting', {
      point: { lng: 2.301, lat: 48.801 },
      shared: { ...path, distance: 1 },
    }),
  ).toThrow();
  expect(as().getJourney(j.id).meeting).toEqual({ lng: 2.3, lat: 48.8 });
});
it('replaces full shared geometry and metrics and invalidates every private approach on unanimous approval', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  const replacement: Path = {
    coordinates: [
      [2.301, 48.801],
      [2.305, 48.806],
      [2.31, 48.81],
    ],
    distance: 1333,
    duration: 966,
    destination: { lng: 2.31, lat: 48.81 },
  };
  const proposal = as().action(
    j.id,
    { action: 'propose_meeting', point: { lng: 2.301, lat: 48.801 }, requestId: 'replacement' },
    replacement,
  );
  expect(proposal.shared.distance).toBe(1400);
  const agreed = act(j.id, 'alice', 'approve_meeting');
  expect(agreed.shared).toEqual(replacement);
  expect(as().getJourney(j.id).myBefore).toBeNull();
  expect(
    agreed.participants.every((p) => p.stage === 'preparing' && !p.arrived && !p.confirmed),
  ).toBe(true);
});
it('attaches a missing final private path after solo recovery without another stage notice', () => {
  const j = create();
  act(j.id, 'alice', 'accept');
  act(j.id, 'alice', 'leave');
  act(j.id, 'alice', 'start_solo');
  const before = as('alice').getJourney(j.id);
  const notices = state.notices.length;
  const route: Path = {
    coordinates: [
      [2.302, 48.802],
      [2.303, 48.803],
    ],
    distance: 200,
    duration: 150,
    destination: { lng: 2.303, lat: 48.803 },
  };
  const domain = as('alice');
  const body = {
    action: 'start_solo',
    after: route,
    participantId: 'camille',
    requestId: 'private-solo-recovery',
  };
  const attached = domain.action(j.id, body);
  expect(attached.myAfter).toEqual(route);
  expect(attached.participants.find((p) => p.profile.id === 'alice')?.stage).toBe('solo');
  expect(attached.revision).toBe(before.revision + 1);
  expect(as().getJourney(j.id).myAfter).toEqual(privatePath);
  expect(JSON.stringify(as().getJourney(j.id))).not.toContain('2.303');
  expect(state.notices.length).toBe(notices);
  expect(domain.changes).toEqual([{ users: ['alice'], resource: 'journeys', id: j.id }]);
  expect(as('alice').action(j.id, body).revision).toBe(attached.revision);
  expect(state.notices.length).toBe(notices);
});
it('rejects replacing an existing solo destination and attaching a path after arrival', () => {
  const j = create();
  act(j.id, 'camille', 'cancel');
  act(j.id, 'camille', 'start_solo');
  expect(() =>
    act(j.id, 'camille', 'start_solo', { after: { ...privatePath, distance: 123 } }),
  ).toThrow();
  expect(as().getJourney(j.id).myAfter).toEqual(privatePath);
  act(j.id, 'alice', 'start_solo');
  act(j.id, 'alice', 'arrive_destination');
  expect(() => act(j.id, 'alice', 'start_solo', { after: privatePath })).toThrow();
  expect(as('alice').getJourney(j.id).myAfter).toBeNull();
});
