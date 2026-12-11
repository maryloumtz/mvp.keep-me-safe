import { Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { initialState } from './mvp.domain.js';
// Statut CNI des comptes déjà enregistrés (idempotent) : Alice est vérifiée.
const VERIFIED_PROFILES = `
UPDATE mvp_demo.state SET data = jsonb_set(data, '{profiles}', (
  SELECT jsonb_agg(CASE WHEN p->>'id' = 'alice' THEN p || '{"verified": true}' ELSE p END ORDER BY i)
  FROM jsonb_array_elements(data->'profiles') WITH ORDINALITY AS e(p, i)))
WHERE id = 1 AND EXISTS (
  SELECT 1 FROM jsonb_array_elements(data->'profiles') p
  WHERE p->>'id' = 'alice' AND p->'verified' IS DISTINCT FROM 'true'::jsonb)`;
import type { State } from './mvp.types.js';
import { createHash, randomBytes } from 'node:crypto';

export const migration = `
CREATE SCHEMA IF NOT EXISTS mvp_demo;
CREATE TABLE IF NOT EXISTS mvp_demo.state (id smallint PRIMARY KEY CHECK (id = 1), data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS mvp_demo.sessions (token_hash text PRIMARY KEY, user_id text NOT NULL, expires_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS mvp_demo_sessions_expiry ON mvp_demo.sessions(expires_at);
CREATE TABLE IF NOT EXISTS mvp_demo.accounts (email text PRIMARY KEY, user_id text NOT NULL UNIQUE, password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
`;
@Injectable()
export class MvpRepository implements OnModuleDestroy {
  private readonly logger = new Logger(MvpRepository.name);
  private pool?: Pool;
  private ready?: Promise<void>;
  constructor(private readonly config: ConfigService) {}
  enabled(): boolean {
    return this.config.get('DEMO_MODE') === 'true' && this.config.get('NODE_ENV') !== 'production';
  }
  private async database(): Promise<Pool> {
    if (!this.enabled())
      throw new ServiceUnavailableException('Service de trajets partagés désactivé.');
    if (!this.pool) {
      const connectionString = this.config.get<string>('DATABASE_URL');
      if (!connectionString)
        throw new ServiceUnavailableException('La base de démonstration n’est pas configurée.');
      this.pool = new Pool({
        connectionString,
        max: 5,
        connectionTimeoutMillis: 5000,
        statement_timeout: 10000,
        application_name: 'keepmesafe_demo',
      });
      // pg removes failed idle clients itself; handling this event prevents a process crash
      // and the next request obtains a fresh connection. Never log the Client/error object.
      this.pool.on('error', () => {
        this.logger.warn('Connexion PostgreSQL interrompue ; reconnexion à la prochaine requête.');
      });
    }
    if (!this.ready) {
      this.ready = (async () => {
        await this.pool!.query(migration);
        await this.pool!.query(
          'INSERT INTO mvp_demo.state (id,data) VALUES (1,$1::jsonb) ON CONFLICT (id) DO NOTHING',
          [JSON.stringify(initialState())],
        );
        await this.pool!.query(VERIFIED_PROFILES);
      })().catch((error) => {
        this.ready = undefined;
        throw error;
      });
    }
    await this.ready;
    return this.pool;
  }
  async transaction<T>(operation: (state: State) => T): Promise<T> {
    const pool = await this.database();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<{ data: State }>(
        'SELECT data FROM mvp_demo.state WHERE id=1 FOR UPDATE',
      );
      const state = result.rows[0].data;
      const value = operation(state);
      await client.query('UPDATE mvp_demo.state SET data=$1::jsonb, updated_at=now() WHERE id=1', [
        JSON.stringify(state),
      ]);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
  async createSession(userId: string) {
    const pool = await this.database();
    const token = randomBytes(32).toString('hex');
    const hash = this.hash(token);
    const expiresAt = new Date(Date.now() + 12 * 3600000);
    await pool.query('DELETE FROM mvp_demo.sessions WHERE expires_at < now()');
    await pool.query(
      'INSERT INTO mvp_demo.sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)',
      [hash, userId, expiresAt],
    );
    return { token, expiresAt };
  }
  async session(
    cookie: string | undefined,
  ): Promise<{ userId: string; hash: string; expiresAt: Date } | null> {
    const token = cookie
      ?.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('kms_demo='))
      ?.slice(9);
    if (!token || !/^[a-f0-9]{64}$/u.test(token)) return null;
    const pool = await this.database();
    const hash = this.hash(token);
    const rows = await pool.query<{ user_id: string; expires_at: Date }>(
      'SELECT user_id,expires_at FROM mvp_demo.sessions WHERE token_hash=$1 AND expires_at>now()',
      [hash],
    );
    return rows.rows[0]
      ? { userId: rows.rows[0].user_id, expiresAt: rows.rows[0].expires_at, hash }
      : null;
  }
  async revokeSession(cookie: string | undefined) {
    const session = await this.session(cookie);
    if (session) {
      const pool = await this.database();
      await pool.query('DELETE FROM mvp_demo.sessions WHERE token_hash=$1', [session.hash]);
    }
    return session?.hash;
  }
  /** Retourne false si l'adresse est déjà utilisée. */
  async createAccount(email: string, userId: string, passwordHash: string): Promise<boolean> {
    const pool = await this.database();
    const result = await pool.query(
      'INSERT INTO mvp_demo.accounts(email,user_id,password_hash) VALUES($1,$2,$3) ON CONFLICT (email) DO NOTHING',
      [email, userId, passwordHash],
    );
    return result.rowCount === 1;
  }
  async deleteAccount(userId: string) {
    const pool = await this.database();
    await pool.query('DELETE FROM mvp_demo.accounts WHERE user_id=$1', [userId]);
  }
  async findAccount(email: string): Promise<{ userId: string; passwordHash: string } | null> {
    const pool = await this.database();
    const rows = await pool.query<{ user_id: string; password_hash: string }>(
      'SELECT user_id,password_hash FROM mvp_demo.accounts WHERE email=$1',
      [email],
    );
    const row = rows.rows[0];
    return row ? { userId: row.user_id, passwordHash: row.password_hash } : null;
  }
  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
  async onModuleDestroy() {
    await this.pool?.end();
  }
}
