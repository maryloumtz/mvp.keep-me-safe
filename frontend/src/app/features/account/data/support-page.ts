import { Directive, OnDestroy, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MvpApiService } from '../../../core/mvp/mvp-api.service';

/** Ionic keeps routed pages alive: fetch on entry, stop reacting on leave. */
@Directive()
export abstract class SupportPage implements OnDestroy {
  readonly api = inject(MvpApiService);
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly error = signal('');
  readonly success = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  protected active = false;
  private generation = 0;
  private sessionOwner = '';
  protected onIdentityChanged(): void {}
  private readonly refreshEffect = effect(() => {
    this.api.changes();
    if (this.active)
      untracked(() => {
        if (this.api.me()) void this.refresh();
      });
  });
  ionViewWillEnter(): void {
    this.active = true;
    void this.refresh();
  }
  ionViewWillLeave(): void {
    this.active = false;
    this.generation++;
  }
  ngOnDestroy(): void {
    this.ionViewWillLeave();
    this.refreshEffect.destroy();
  }
  protected abstract load(): Promise<() => void>;
  async refresh(): Promise<void> {
    if (!this.active) return;
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    try {
      const me = await this.api.ensureSession();
      if (!this.active || generation !== this.generation) return;
      if (this.sessionOwner && this.sessionOwner !== me.id) {
        this.success.set('');
        this.onIdentityChanged();
      }
      this.sessionOwner = me.id;
      const commit = await this.load();
      if (this.active && generation === this.generation) commit();
    } catch (error) {
      if (this.active && generation === this.generation) this.fail(error);
    } finally {
      if (this.active && generation === this.generation) this.loading.set(false);
    }
  }
  protected fail(error: unknown): void {
    this.error.set(
      error instanceof Error ? error.message : 'Action indisponible. Réessaie dans un instant.',
    );
  }
  protected async perform(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      await action();
    } catch (error) {
      this.fail(error);
    } finally {
      this.busy.set(false);
    }
  }
}
