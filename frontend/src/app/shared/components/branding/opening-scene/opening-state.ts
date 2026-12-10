import { Injectable, signal } from '@angular/core';
import { OpeningPhase } from './opening-choreography';

/** Etat de la scène, indépendant des pages conservées/recréées par Ionic. */
@Injectable({ providedIn: 'root' })
export class OpeningState {
  readonly run = signal(0);
  readonly covered = signal(false);
  readonly phase = signal<OpeningPhase | 'off'>('off');
  mode: 'off' | 'opening' | 'login' = 'off';
  ready = false;
  anchor: HTMLElement | null = null;
  mascotAnchor: HTMLElement | null = null;
  begin(): void {
    this.mode = 'opening';
    this.ready = false;
    this.covered.set(true);
    this.phase.set('calm');
    this.run.update((n) => n + 1);
  }
  connectLogin(anchor: HTMLElement, mascotAnchor: HTMLElement): void {
    this.anchor = anchor;
    this.mascotAnchor = mascotAnchor;
    this.ready = true;
    if (this.mode === 'off') {
      this.mode = 'login';
      this.run.update((n) => n + 1);
    }
  }
  uncover(): void {
    this.mode = 'login';
    this.covered.set(false);
  }
  stop(): void {
    this.mode = 'off';
    this.ready = false;
    this.anchor = null;
    this.mascotAnchor = null;
    this.covered.set(false);
    this.phase.set('off');
    this.run.update((n) => n + 1);
  }
}
