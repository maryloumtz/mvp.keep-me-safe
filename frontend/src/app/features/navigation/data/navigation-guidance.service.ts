import { Injectable, OnDestroy, signal, inject } from '@angular/core';
import { MvpApiService } from '../../../core/mvp/mvp-api.service';
import type { Guidance } from './navigation-engine';

@Injectable()
export class NavigationGuidanceService implements OnDestroy {
  private readonly api = inject(MvpApiService);
  readonly voice = signal(localStorage.getItem('keepmesafe.voice.enabled') === 'true');
  readonly notifications = signal(false);
  readonly feedback = signal('');
  readonly current = signal<Guidance | null>(null);
  readonly event = signal('');
  private announced = new Set<string>();
  publish(instruction: Guidance, event = false): void {
    if (event) this.event.set(instruction.text);
    else this.current.set(instruction);
    if (this.announced.has(instruction.id) || document.hidden) return;
    this.announced.add(instruction.id);
    if (this.voice() && 'speechSynthesis' in window) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(instruction.text);
      utterance.lang = 'fr-FR';
      utterance.voice =
        speechSynthesis.getVoices().find((voice) => voice.lang.startsWith('fr')) ?? null;
      utterance.onerror = () =>
        this.feedback.set('Lecture vocale indisponible. Le guidage visuel reste actif.');
      speechSynthesis.speak(utterance);
    }
    if (
      this.notifications() &&
      this.api.me()?.preferences['notifications'] !== false &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification('KeepMeSafe · guidage', { body: instruction.text, tag: instruction.id });
      } catch {
        this.feedback.set(
          'Ce navigateur ne permet pas ces notifications. Consulte le guidage dans l’application.',
        );
      }
    }
  }
  toggleVoice(): void {
    if (!('speechSynthesis' in window)) {
      this.feedback.set('La synthèse vocale est indisponible sur ce navigateur.');
      return;
    }
    this.voice.update((value) => !value);
    localStorage.setItem('keepmesafe.voice.enabled', String(this.voice()));
    if (!this.voice()) speechSynthesis.cancel();
    else if (this.current()) {
      this.announced.delete(this.current()!.id);
      this.publish(this.current()!);
    }
  }
  async enableNotifications(): Promise<void> {
    if (this.api.me()?.preferences['notifications'] === false) {
      this.feedback.set(
        'Les notifications sont désactivées dans tes paramètres. Active-les dans ton compte si tu le souhaites.',
      );
      return;
    }
    if (!('Notification' in window)) {
      this.feedback.set('Notifications non disponibles dans ce navigateur.');
      return;
    }
    try {
      this.notifications.set((await Notification.requestPermission()) === 'granted');
      this.feedback.set(
        this.notifications()
          ? 'Notifications de guidage activées tant que cette page est active.'
          : 'Permission refusée. Le guidage visuel reste disponible.',
      );
    } catch {
      this.feedback.set('Permission de notification indisponible.');
    }
  }
  pause(): void {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  ngOnDestroy(): void {
    this.pause();
  }
}
