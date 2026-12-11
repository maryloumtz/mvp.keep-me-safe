import { DestroyRef, Injectable, NgZone, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Me, Persona } from './mvp.models';
import type { Socket } from 'socket.io-client';

export class MvpApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

@Injectable({ providedIn: 'root' })
export class MvpApiService {
  readonly me = signal<Me | null>(null);
  readonly changes = signal(0);
  readonly online = signal(navigator.onLine);
  readonly realtime = signal(false);
  readonly demo = environment.demoMode;
  private readonly zone = inject(NgZone);
  private socket?: Socket;
  private connecting = false;
  private generation = 0;
  private pendingSession?: Promise<Me>;
  private sessionGeneration = 0;
  private authQueue: Promise<void> = Promise.resolve();
  private readonly events = new AbortController();
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    window.addEventListener('offline', () => this.online.set(false), {
      signal: this.events.signal,
    });
    window.addEventListener(
      'online',
      () => {
        this.online.set(true);
        this.refresh();
      },
      { signal: this.events.signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden) this.refresh();
      },
      { signal: this.events.signal },
    );
    inject(DestroyRef).onDestroy(() => {
      this.disconnect();
      this.events.abort();
    });
  }
  get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }
  post<T>(path: string, body: unknown = {}): Promise<T> {
    return this.request<T>('POST', path, body);
  }
  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }
  delete<T = void>(path: string): Promise<T> {
    return this.request<T>('DELETE', path);
  }

  // Cookie mutations are serialized: a slow previous login must never overwrite
  // the cookie or identity selected by a later login/logout.
  private queueAuth<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.authQueue.then(operation, operation);
    this.authQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  private assertSession(generation: number): void {
    if (generation !== this.sessionGeneration)
      throw new MvpApiError('La session a changé. Réessayez avec le profil actif.', 409);
  }
  async ensureSession(persona: Persona = 'camille'): Promise<Me> {
    if (this.pendingSession) return this.pendingSession;
    const current = this.me();
    if (current) return current;
    if (!environment.demoMode)
      throw new MvpApiError('La connexion est indisponible dans cet environnement.', 403);
    const generation = this.sessionGeneration;
    const pending = this.queueAuth(async () => {
      this.assertSession(generation);
      let me: Me;
      try {
        me = await this.get<Me>('/me');
      } catch (error) {
        this.assertSession(generation);
        if (!(error instanceof MvpApiError) || error.status !== 401) throw error;
        me = await this.post<Me>('/auth/demo', { persona });
      }
      this.assertSession(generation);
      this.me.set(me);
      void this.connectRealtime();
      return me;
    });
    this.pendingSession = pending;
    try {
      return await pending;
    } finally {
      if (this.pendingSession === pending) this.pendingSession = undefined;
    }
  }
  switchPersona(persona: Persona): Promise<Me> {
    return this.authenticate('/auth/demo', { persona });
  }
  login(email: string, password: string): Promise<Me> {
    return this.authenticate('/auth/login', { email, password });
  }
  register(account: { name: string; age: number; email: string; password: string }): Promise<Me> {
    return this.authenticate('/auth/register', account);
  }
  private async authenticate(path: string, body: unknown): Promise<Me> {
    if (!environment.demoMode)
      throw new MvpApiError('Connexion indisponible dans cet environnement.', 403);
    const generation = ++this.sessionGeneration;
    this.disconnect();
    this.me.set(null);
    const pending = this.queueAuth(async () => {
      this.assertSession(generation);
      const me = await this.post<Me>(path, body);
      this.assertSession(generation);
      this.me.set(me);
      void this.connectRealtime();
      this.refresh();
      return me;
    });
    this.pendingSession = pending;
    try {
      return await pending;
    } finally {
      if (this.pendingSession === pending) this.pendingSession = undefined;
    }
  }
  async logout(): Promise<void> {
    const generation = ++this.sessionGeneration;
    this.disconnect();
    this.me.set(null);
    this.pendingSession = undefined;
    await this.queueAuth(async () => {
      this.assertSession(generation);
      await this.post('/auth/logout');
      this.refresh();
    });
  }
  refresh(): void {
    this.changes.update((n) => n + 1);
  }
  async connectRealtime(): Promise<void> {
    if (this.socket || this.connecting || !this.me()) return;
    this.connecting = true;
    const generation = this.generation;
    try {
      const { io } = await import('socket.io-client');
      if (generation !== this.generation || !this.me()) return;
      const socket = io({
        path: '/socket.io',
        withCredentials: true,
        ...(environment.realtimePollingOnly ? { transports: ['polling'] } : {}),
      });
      this.socket = socket;
      socket.on('connect', () =>
        this.zone.run(() => {
          this.realtime.set(true);
          this.online.set(true);
          this.refresh();
        }),
      );
      socket.on('disconnect', () => this.zone.run(() => this.realtime.set(false)));
      socket.on('connect_error', () => this.zone.run(() => this.realtime.set(false)));
      socket.on('mvp:changed', () => this.zone.run(() => this.refresh()));
      // Relecture de secours : pas de transition locale lorsque le réseau est indisponible.
      this.timer = setInterval(() => {
        if (!document.hidden && this.me()) this.refresh();
      }, 15000);
    } finally {
      this.connecting = false;
    }
  }
  private disconnect(): void {
    this.generation++;
    this.socket?.disconnect();
    this.socket = undefined;
    clearInterval(this.timer);
    this.realtime.set(false);
  }
  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!path.startsWith('/') || path.startsWith('//'))
      throw new MvpApiError('Requête invalide.', 400);
    const sessionGeneration = this.sessionGeneration;
    let response: Response;
    try {
      response = await fetch(`${environment.apiBaseUrl}/mvp${path}`, {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'KeepMeSafe' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      this.online.set(false);
      throw new MvpApiError(
        'Connexion au serveur indisponible. Réessayez lorsque le réseau revient.',
        0,
      );
    }
    this.online.set(true);
    if (!response.ok) {
      const value: unknown = await response.json().catch(() => null);
      const message =
        value &&
        typeof value === 'object' &&
        'message' in value &&
        typeof value.message === 'string'
          ? value.message
          : 'L’action n’a pas pu être enregistrée. Réessayez.';
      if (response.status === 401 && sessionGeneration === this.sessionGeneration) {
        this.me.set(null);
        this.disconnect();
      }
      throw new MvpApiError(message, response.status);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }
}
