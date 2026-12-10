import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import request from 'supertest';
import { io, type Socket } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { AppModule } from '../src/app.module.js';
import { MvpRepository } from '../src/mvp/mvp.repository.js';
import { MvpDomain } from '../src/mvp/mvp.domain.js';
import type { Journey } from '../src/mvp/mvp.types.js';

// Explicit opt-in: integration tests add isolated fictitious records to mvp_demo.
const integration = process.env.MVP_INTEGRATION === 'true' ? describe : describe.skip;
integration('Persistent MVP HTTP and socket integration', () => {
  let app: INestApplication;
  let base: string;
  let camille: string;
  let alice: string;
  let lou: string;
  let socket: Socket;
  const headers = { 'X-Requested-With': 'KeepMeSafe' };
  const payload = {
    participantIds: ['alice'],
    before: null,
    shared: {
      coordinates: [
        [2.3, 48.8],
        [2.31, 48.81],
      ],
      distance: 1000,
      duration: 800,
      destination: { lng: 2.31, lat: 48.81 },
    },
    after: {
      coordinates: [
        [2.31, 48.81],
        [2.319876, 48.819876],
      ],
      distance: 800,
      duration: 600,
      destination: { lng: 2.319876, lat: 48.819876 },
    },
    departureAt: new Date().toISOString(),
    requestId: randomUUID(),
  };
  async function login(persona: string) {
    const result = await request(base)
      .post('/api/mvp/auth/demo')
      .set(headers)
      .send({ persona })
      .expect(201);
    expect(result.body.verified).toBe(false);
    expect(result.headers['set-cookie'][0]).toContain('HttpOnly');
    return result.headers['set-cookie'][0].split(';')[0] as string;
  }
  const action = (id: string, cookie: string, name: string, key = randomUUID()) =>
    request(base)
      .post(`/api/mvp/journeys/${id}/actions`)
      .set(headers)
      .set('Cookie', cookie)
      .send({ action: name, requestId: key });
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useWebSocketAdapter(new IoAdapter(app));
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
    camille = await login('camille');
    alice = await login('alice');
    lou = await login('lou');
  }, 20000);
  afterAll(async () => {
    socket?.disconnect();
    await app?.close();
  });
  it('rejects unauthenticated, forged origin, and unsafe form requests', async () => {
    await request(base).get('/api/mvp/me').expect(401);
    await request(base).post('/api/mvp/auth/demo').send({ persona: 'alice' }).expect(403);
    await request(base)
      .post('/api/mvp/auth/demo')
      .set(headers)
      .set('Origin', 'https://evil.example')
      .send({ persona: 'alice' })
      .expect(403);
  });
  it('synchronizes two authenticated users, filters paths, persists restart, deduplicates concurrent actions', async () => {
    const created = await request(base)
      .post('/api/mvp/journeys')
      .set(headers)
      .set('Cookie', camille)
      .send(payload)
      .expect(201);
    const j = created.body as Journey;
    const duplicate = await request(base)
      .post('/api/mvp/journeys')
      .set(headers)
      .set('Cookie', camille)
      .send(payload)
      .expect(201);
    expect(duplicate.body.id).toBe(j.id);
    const invited = await request(base)
      .get(`/api/mvp/journeys/${j.id}`)
      .set('Cookie', alice)
      .expect(200);
    expect(invited.body.myAfter).toBeNull();
    expect(JSON.stringify(invited.body)).not.toContain('2.319876');
    await request(base).get(`/api/mvp/journeys/${j.id}`).set('Cookie', lou).expect(403);
    await action(j.id, lou, 'accept').expect(403);
    socket = io(base, {
      transports: ['websocket'],
      extraHeaders: { Cookie: alice, Origin: base },
      reconnection: false,
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    // Wait until server-side cookie validation has joined the private room.
    await new Promise<void>((resolve) => socket.once('mvp:changed', () => resolve()));
    const changed = new Promise<Record<string, unknown>>((resolve) => {
      socket.on('mvp:changed', (data) => {
        if (data.id === j.id) resolve(data);
      });
    });
    await action(j.id, alice, 'accept').expect(201);
    expect(await changed).toEqual({ resource: 'journeys', id: j.id });
    for (const cookie of [camille, alice]) {
      await action(j.id, cookie, 'start_meeting').expect(201);
      await action(j.id, cookie, 'arrive_meeting').expect(201);
    }
    await action(j.id, camille, 'confirm_presence').expect(201);
    await action(j.id, camille, 'start_shared').expect(409);
    await action(j.id, alice, 'confirm_presence').expect(201);
    const key = randomUUID();
    const launched = await Promise.all([
      action(j.id, camille, 'start_shared', key),
      action(j.id, camille, 'start_shared', key),
    ]);
    expect(launched.map((r) => r.status)).toEqual([201, 201]);
    expect(launched[0].body.revision).toBe(launched[1].body.revision);
    const config = app.get(ConfigService);
    const reopened = new MvpRepository(config);
    try {
      const recovered = await reopened.transaction((state) =>
        new MvpDomain(state, 'alice').getJourney(j.id),
      );
      expect(recovered.startedAt).toBe(launched[0].body.startedAt);
      expect(recovered.status).toBe('shared');
    } finally {
      await reopened.onModuleDestroy();
    }
    await action(j.id, camille, 'arrive_separation').expect(201);
    await action(j.id, camille, 'start_solo').expect(201);
    const arrived = await action(j.id, camille, 'arrive_destination').expect(201);
    expect(
      arrived.body.participants.find((p: { profile: { id: string } }) => p.profile.id === 'alice')
        .stage,
    ).toBe('shared');
    const review = {
      journeyId: j.id,
      participantId: 'alice',
      stars: 5,
      comment: 'Test intégration fictif',
      requestId: randomUUID(),
    };
    await request(base)
      .post('/api/mvp/reviews')
      .set(headers)
      .set('Cookie', camille)
      .send(review)
      .expect(201);
    await request(base)
      .post('/api/mvp/reviews')
      .set(headers)
      .set('Cookie', camille)
      .send({ ...review, requestId: randomUUID() })
      .expect(409);
    const contact = await request(base)
      .post('/api/mvp/contact-requests')
      .set(headers)
      .set('Cookie', camille)
      .send({
        journeyId: j.id,
        participantId: 'alice',
        message: 'Merci ! Test fictif.',
        requestId: randomUUID(),
      })
      .expect(201);
    await request(base)
      .post(`/api/mvp/contact-requests/${contact.body.id}/respond`)
      .set(headers)
      .set('Cookie', camille)
      .send({ accept: true })
      .expect(403);
    await request(base)
      .post(`/api/mvp/contact-requests/${contact.body.id}/respond`)
      .set(headers)
      .set('Cookie', alice)
      .send({ accept: true })
      .expect(201);
    await action(j.id, alice, 'arrive_separation').expect(201);
    await action(j.id, alice, 'start_solo').expect(201);
    const completed = await action(j.id, alice, 'arrive_destination').expect(201);
    expect(completed.body.status).toBe('completed');
  }, 20000);
  it('keeps the existing meeting on provider failure and swaps only a fresh server-calculated route after unanimity', async () => {
    const created = await request(base)
      .post('/api/mvp/journeys')
      .set(headers)
      .set('Cookie', camille)
      .send({ ...payload, requestId: randomUUID() })
      .expect(201);
    const id = created.body.id as string;
    await action(id, alice, 'accept').expect(201);
    const proposal = {
      action: 'propose_meeting',
      point: { lng: 2.301, lat: 48.801 },
      requestId: randomUUID(),
      shared: {
        coordinates: [
          [0, 0],
          [1, 1],
        ],
        distance: 1,
        duration: 1,
        destination: { lng: 1, lat: 1 },
      },
    };
    const fetcher = vi.spyOn(globalThis, 'fetch');
    try {
      fetcher.mockRejectedValue(new Error('offline'));
      await request(base)
        .post(`/api/mvp/journeys/${id}/actions`)
        .set(headers)
        .set('Cookie', camille)
        .send(proposal)
        .expect(503);
      const unchanged = await request(base)
        .get(`/api/mvp/journeys/${id}`)
        .set('Cookie', camille)
        .expect(200);
      expect(unchanged.body.meeting).toEqual({ lng: 2.3, lat: 48.8 });
      expect(unchanged.body.meetingProposal).toBeNull();
      fetcher.mockResolvedValue(
        new Response(
          JSON.stringify({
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
          }),
          { status: 200 },
        ),
      );
      const proposed = await request(base)
        .post(`/api/mvp/journeys/${id}/actions`)
        .set(headers)
        .set('Cookie', camille)
        .send(proposal)
        .expect(201);
      expect(proposed.body.shared.distance).toBe(1000);
      expect(proposed.body.meetingProposal.shared.distance).toBe(1333);
      fetcher.mockRejectedValue(new Error('offline again'));
      const replay = await request(base)
        .post(`/api/mvp/journeys/${id}/actions`)
        .set(headers)
        .set('Cookie', camille)
        .send(proposal)
        .expect(201);
      expect(replay.body.revision).toBe(proposed.body.revision);
      const accepted = await action(id, alice, 'approve_meeting').expect(201);
      expect(accepted.body.shared.coordinates).toEqual([
        [2.301, 48.801],
        [2.305, 48.806],
        [2.31, 48.81],
      ]);
      expect(accepted.body.shared.distance).toBe(1333);
      expect(accepted.body.shared.duration).toBe(966);
      expect(accepted.body.myBefore).toBeNull();
      await action(id, camille, 'cancel').expect(201);
    } finally {
      fetcher.mockRestore();
    }
  });
  it('persists an invited solo recovery route only for its authenticated owner', async () => {
    const created = await request(base)
      .post('/api/mvp/journeys')
      .set(headers)
      .set('Cookie', camille)
      .send({ ...payload, requestId: randomUUID() })
      .expect(201);
    const id = created.body.id as string;
    await action(id, alice, 'leave').expect(201);
    await action(id, alice, 'start_solo').expect(201);
    const route = {
      coordinates: [
        [2.302, 48.802],
        [2.303, 48.803],
      ],
      distance: 200,
      duration: 150,
      destination: { lng: 2.303, lat: 48.803 },
    };
    const attach = {
      action: 'start_solo',
      after: route,
      participantId: 'camille',
      requestId: randomUUID(),
    };
    const attached = await request(base)
      .post(`/api/mvp/journeys/${id}/actions`)
      .set(headers)
      .set('Cookie', alice)
      .send(attach)
      .expect(201);
    expect(attached.body.myAfter).toEqual(route);
    const owner = await request(base)
      .get(`/api/mvp/journeys/${id}`)
      .set('Cookie', camille)
      .expect(200);
    expect(owner.body.myAfter).toEqual(payload.after);
    expect(JSON.stringify(owner.body)).not.toContain('2.303');
    const replay = await request(base)
      .post(`/api/mvp/journeys/${id}/actions`)
      .set(headers)
      .set('Cookie', alice)
      .send(attach)
      .expect(201);
    expect(replay.body.revision).toBe(attached.body.revision);
    await request(base)
      .post(`/api/mvp/journeys/${id}/actions`)
      .set(headers)
      .set('Cookie', alice)
      .send({ ...attach, requestId: randomUUID() })
      .expect(409);
    await action(id, alice, 'arrive_destination').expect(201);
    await request(base)
      .post(`/api/mvp/journeys/${id}/actions`)
      .set(headers)
      .set('Cookie', alice)
      .send({ ...attach, requestId: randomUUID() })
      .expect(409);
  });
  it('stores private reports and enforces trusted-contact ownership', async () => {
    const report = await request(base)
      .post('/api/mvp/reports')
      .set(headers)
      .set('Cookie', camille)
      .send({
        category: 'lighting',
        comment: 'Private test note',
        location: { lng: 2.301234, lat: 48.801234 },
        requestId: randomUUID(),
      })
      .expect(201);
    const map = await request(base).get('/api/mvp/reports/map').set('Cookie', alice).expect(200);
    const publicReport = map.body.find((r: { id: string }) => r.id === report.body.id);
    expect(publicReport).toEqual({
      id: report.body.id,
      category: 'lighting',
      location: { lng: 2.301, lat: 48.801 },
    });
    const contact = await request(base)
      .post('/api/mvp/trusted-contacts')
      .set(headers)
      .set('Cookie', camille)
      .send({ name: 'Test fictif', phone: '+33600000000' })
      .expect(201);
    await request(base)
      .delete(`/api/mvp/trusted-contacts/${contact.body.id}`)
      .set(headers)
      .set('Cookie', alice)
      .expect(403);
    await request(base)
      .patch(`/api/mvp/trusted-contacts/${contact.body.id}`)
      .set(headers)
      .set('Cookie', camille)
      .send({ name: 'Test modifié', phone: '+33600000001' })
      .expect(200);
    await request(base)
      .delete(`/api/mvp/trusted-contacts/${contact.body.id}`)
      .set(headers)
      .set('Cookie', camille)
      .expect(200);
  });
  it('recovers after a PostgreSQL idle connection is terminated', async () => {
    const repository = app.get(MvpRepository);
    await request(base).get('/api/mvp/me').set('Cookie', camille).expect(200);
    const internalPool = (repository as unknown as { pool: Pool }).pool;
    const client = await internalPool.connect();
    const result = await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    client.release();
    const terminator = new Pool({
      connectionString: app.get(ConfigService).get<string>('DATABASE_URL'),
    });
    try {
      const disconnected = new Promise<void>((resolve) =>
        internalPool.once('error', () => resolve()),
      );
      await terminator.query('SELECT pg_terminate_backend($1)', [result.rows[0].pid]);
      await disconnected;
      const restored = await request(base).get('/api/mvp/me').set('Cookie', camille).expect(200);
      expect(restored.body.id).toBe('camille');
    } finally {
      await terminator.end();
    }
  });
  it('revokes sessions and disconnects their sockets on logout', async () => {
    const disconnected = new Promise<void>((resolve) => socket.once('disconnect', () => resolve()));
    await request(base).post('/api/mvp/auth/logout').set(headers).set('Cookie', alice).expect(201);
    await disconnected;
    await request(base).get('/api/mvp/me').set('Cookie', alice).expect(401);
  });
});
