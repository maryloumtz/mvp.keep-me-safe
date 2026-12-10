import { Injectable, computed, effect, inject, signal, OnDestroy } from '@angular/core';
import { MvpApiService } from '../../../core/mvp/mvp-api.service';
import type { Journey } from '../../../core/mvp/mvp.models';
import { JourneyViewScope } from './journey-view-scope';

@Injectable()
export class JourneySessionService implements OnDestroy {
  readonly api = inject(MvpApiService);
  private readonly storedJourney = signal<Journey | null>(null);
  private readonly viewer = signal('');
  readonly journey = computed(() =>
    this.viewer() === this.api.me()?.id ? this.storedJourney() : null,
  );
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly self = computed(() =>
    this.journey()?.participants.find((p) => p.profile.id === this.api.me()?.id),
  );
  readonly peers = computed(
    () => this.journey()?.participants.filter((p) => p.profile.id !== this.api.me()?.id) ?? [],
  );
  readonly ready = computed(
    () =>
      !!this.journey()?.participants.length &&
      this.journey()!.participants.every((p) => p.arrived && p.confirmed && p.stage !== 'left'),
  );
  private id = '';
  private disposed = false;
  private active = true;
  private readonly scope = new JourneyViewScope();
  private readonly refreshTimer = setInterval(() => {
    if (this.active && this.id && document.visibilityState === 'visible') void this.refresh();
  }, 12000);
  constructor() {
    effect(() => {
      this.api.changes();
      const identity = this.api.me()?.id ?? '';
      this.selectViewer(identity);
      if (this.active && this.id && identity) void this.refresh();
    });
  }
  private selectViewer(identity: string): void {
    if (!this.scope.select(identity, this.id)) return;
    this.storedJourney.set(null);
    this.viewer.set(identity);
    this.error.set('');
    this.busy.set(false);
  }
  private current(generation: number, id: string, identity: string): boolean {
    return (
      !this.disposed &&
      this.scope.accepts(generation) &&
      this.id === id &&
      this.api.me()?.id === identity
    );
  }
  async open(id: string): Promise<void> {
    this.id = id;
    this.selectViewer(this.api.me()?.id ?? '');
    this.loading.set(true);
    try {
      const me = await this.api.ensureSession();
      if (this.disposed || this.id !== id) return;
      this.selectViewer(me.id);
      void this.api.connectRealtime();
      await this.refresh();
    } catch (error) {
      if (!this.disposed && this.id === id) this.error.set(this.message(error));
    } finally {
      if (!this.disposed && this.id === id) this.loading.set(false);
    }
  }
  setActive(active: boolean): void {
    this.active = active;
    if (active) void this.refresh();
  }
  async refresh(): Promise<void> {
    if (!this.active) return;
    const identity = this.api.me()?.id;
    if (!identity || !this.id) return;
    this.selectViewer(identity);
    const generation = this.scope.capture();
    const id = this.id;
    try {
      const journey = await this.api.get<Journey>(`/journeys/${encodeURIComponent(id)}`);
      if (!this.current(generation, id, identity)) return;
      this.error.set('');
      if (!this.journey() || journey.revision > this.journey()!.revision)
        this.storedJourney.set(journey);
    } catch (error) {
      if (this.current(generation, id, identity)) this.error.set(this.message(error));
    }
  }
  async act(action: string, extra: Record<string, unknown> = {}): Promise<boolean> {
    const identity = this.api.me()?.id;
    if (!identity) return false;
    this.selectViewer(identity);
    if (this.busy()) return false;
    const generation = this.scope.capture();
    const id = this.id;
    this.busy.set(true);
    this.error.set('');
    try {
      const journey = await this.api.post<Journey>(`/journeys/${encodeURIComponent(id)}/actions`, {
        action,
        requestId: crypto.randomUUID(),
        ...extra,
      });
      if (!this.current(generation, id, identity)) return false;
      if (!this.journey() || journey.revision > this.journey()!.revision)
        this.storedJourney.set(journey);
      return true;
    } catch (error) {
      if (this.current(generation, id, identity)) this.error.set(this.message(error));
      return false;
    } finally {
      if (this.current(generation, id, identity)) this.busy.set(false);
    }
  }
  private message(error: unknown): string {
    return error instanceof Error ? error.message : 'Connexion indisponible. Réessaie.';
  }
  ngOnDestroy(): void {
    this.disposed = true;
    clearInterval(this.refreshTimer);
  }
}
