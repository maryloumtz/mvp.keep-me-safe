import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavController } from '@ionic/angular';
import { SupportPage } from '../../../account/data/support-page';
import { SOS_MESSAGES, safeReturnTo, smsLink } from '../../../account/data/support-helpers';
import { TrustedContact } from '../../../../core/mvp/mvp.models';
import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { BackButtonComponent } from '../../../../shared/components/navigation/back-button/back-button.component';
import { environment } from '../../../../../environments/environment';
import {
  SafePlace,
  SafePlacesService,
  formatDistance,
  opening,
} from '../../data/safe-places.service';

/** Durée d'appui pour déclencher l'alerte : assez longue pour éviter un envoi par erreur. */
const HOLD_MS = 1600;
const CALL_DELAY_MS = 4000;
const QUICK_MESSAGE = 'Appelle-moi s’il te plaît, maintenant.';

interface Position {
  lat: number;
  lng: number;
  accuracy: number;
  at: Date;
}
type Alert = 'idle' | 'holding' | 'ready';
type FakeCall = 'off' | 'scheduled' | 'ringing' | 'answered';

@Component({
  selector: 'app-sos',
  standalone: true,
  imports: [RouterLink, IconComponent, BackButtonComponent],
  templateUrl: './sos.page.html',
  styleUrl: './sos.page.scss',
})
export class SosPage extends SupportPage {
  private readonly safePlaces = inject(SafePlacesService);
  private readonly nav = inject(NavController);
  readonly contacts = signal<TrustedContact[]>([]);
  readonly position = signal<Position | null>(null);
  readonly locating = signal(false);
  readonly locationError = signal('');
  readonly nearest = signal<SafePlace | null>(null);
  readonly alert = signal<Alert>('idle');
  readonly progress = signal(0);
  readonly notice = signal('');
  readonly fakeCall = signal<FakeCall>('off');
  readonly callSeconds = signal(0);
  readonly ios = /iPad|iPhone|iPod/i.test(navigator.userAgent);
  readonly mobileComposer = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  readonly formatDistance = formatDistance;
  returnTo = '/home';
  private locationGeneration = 0;
  private holdStart = 0;
  private holdFrame = 0;
  private callTimer?: ReturnType<typeof setTimeout>;
  private callClock?: ReturnType<typeof setInterval>;
  private ring?: { stop: () => void };

  readonly recipients = computed(() =>
    this.contacts()
      .map((contact) => contact.name)
      .join(', '),
  );
  readonly caller = computed(() => this.contacts()[0]?.name ?? 'Maman');
  readonly nearestLabel = computed(() => {
    const place = this.nearest();
    if (!place) return '';
    const kind =
      place.kind === 'angela'
        ? 'Lieu « Demandez Angela »'
        : place.kind === 'gendarmerie'
          ? 'Gendarmerie'
          : 'Commissariat';
    const state = opening(place).open;
    return [kind, state === true ? 'ouvert' : state === false ? 'fermé' : '']
      .filter(Boolean)
      .join(', ');
  });
  readonly sms114 = computed(() => this.smsTo('114', 'J’ai besoin d’aide, je ne peux pas parler.'));

  override ionViewWillEnter(): void {
    this.returnTo = safeReturnTo(this.route.snapshot.queryParamMap.get('returnTo'));
    this.reset();
    super.ionViewWillEnter();
    this.locate();
  }
  override ionViewWillLeave(): void {
    this.locationGeneration++;
    this.locating.set(false);
    this.cancelHold();
    this.endCall();
    super.ionViewWillLeave();
  }
  protected override onIdentityChanged(): void {
    this.contacts.set([]);
  }
  protected async load(): Promise<() => void> {
    const contacts = await this.api.get<TrustedContact[]>('/trusted-contacts');
    return () => this.contacts.set(contacts);
  }

  // --- Appui long sur SOS -------------------------------------------------------------------

  startHold(event?: Event): void {
    event?.preventDefault();
    if (this.alert() === 'holding') return;
    this.alert.set('holding');
    this.notice.set('');
    this.holdStart = performance.now();
    const tick = () => {
      const progress = Math.min(1, (performance.now() - this.holdStart) / HOLD_MS);
      this.progress.set(progress);
      if (progress >= 1) this.trigger();
      else this.holdFrame = requestAnimationFrame(tick);
    };
    this.holdFrame = requestAnimationFrame(tick);
  }
  cancelHold(): void {
    cancelAnimationFrame(this.holdFrame);
    if (this.alert() === 'holding') {
      this.alert.set('idle');
      this.progress.set(0);
    }
  }
  private trigger(): void {
    cancelAnimationFrame(this.holdFrame);
    this.alert.set('ready');
    this.progress.set(1);
    navigator.vibrate?.(40);
    this.send(SOS_MESSAGES[0]);
  }
  reset(): void {
    cancelAnimationFrame(this.holdFrame);
    this.alert.set('idle');
    this.progress.set(0);
    this.notice.set('');
  }

  quickMessage(): void {
    this.send(QUICK_MESSAGE);
  }

  /** Ouvre l'application SMS avec le message et la position ; rien ne part sans validation. */
  private send(text: string): void {
    const phones = this.contacts().map((contact) => contact.phone);
    if (!phones.length) {
      this.reset();
      this.notice.set('Ajoute un contact de confiance pour pouvoir le prévenir.');
      return;
    }
    const body = this.compose(text);
    if (this.mobileComposer) {
      window.location.href = smsLink(phones, body, this.ios);
      this.notice.set('Ton message est prêt dans tes SMS : appuie sur Envoyer.');
    } else
      void navigator.clipboard
        .writeText(body)
        .then(() => this.notice.set('Message copié : colle-le dans ta messagerie.'))
        .catch(() => this.notice.set(body));
  }
  private locationLine(): string {
    const point = this.position();
    if (!point) return '';
    const time = point.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return `Ma position à ${time} (à ${Math.round(point.accuracy)} m près) : https://maps.google.com/?q=${point.lat.toFixed(5)},${point.lng.toFixed(5)}`;
  }
  private compose(text: string): string {
    return [text, this.locationLine(), environment.smsSignature].filter(Boolean).join('\n\n');
  }
  private smsTo(number: string, text: string): string {
    const body = [text, this.locationLine()].filter(Boolean).join(' ');
    return `sms:${number}${this.ios ? '&' : '?'}body=${encodeURIComponent(body)}`;
  }

  // --- Position et lieu sûr le plus proche ----------------------------------------------------

  locate(): void {
    if (!navigator.geolocation || !window.isSecureContext) {
      this.locationError.set('Localisation indisponible');
      return;
    }
    const generation = ++this.locationGeneration;
    this.locating.set(true);
    this.locationError.set('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!this.active || generation !== this.locationGeneration) return;
        this.locating.set(false);
        this.position.set({
          lat: coords.latitude,
          lng: coords.longitude,
          accuracy: coords.accuracy,
          at: new Date(),
        });
        void this.findNearest();
      },
      (error) => {
        if (!this.active || generation !== this.locationGeneration) return;
        this.locating.set(false);
        this.locationError.set(
          error.code === 1 ? 'Active ta localisation' : 'Position introuvable',
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }
  private async findNearest(): Promise<void> {
    const point = this.position();
    if (!point) return;
    try {
      const found = (
        await Promise.all([
          this.safePlaces.nearby(point, 'police', 1),
          this.safePlaces.nearby(point, 'gendarmerie', 1),
          this.safePlaces.nearby(point, 'angela', 1),
        ])
      )
        .flat()
        .sort((a, b) => a.distance - b.distance);
      // Un lieu ouvert un peu plus loin vaut mieux qu'un lieu fermé tout proche.
      this.nearest.set(found.find((place) => opening(place).open !== false) ?? found[0] ?? null);
    } catch {
      this.nearest.set(null);
    }
  }
  goNearest(): void {
    const place = this.nearest();
    if (!place) return;
    void this.nav.navigateBack('/home', {
      queryParams: { lat: place.lat, lng: place.lng, label: place.name, at: Date.now() },
    });
  }

  // --- Faux appel -----------------------------------------------------------------------------

  /** Le téléphone sonne quelques secondes plus tard : le temps de le ranger, puis de s'éclipser. */
  scheduleCall(): void {
    this.endCall();
    this.fakeCall.set('scheduled');
    // Le son est préparé pendant le geste (exigence iOS) et programmé pour dans 4 s.
    this.startRingtone(CALL_DELAY_MS / 1000);
    this.callTimer = setTimeout(() => {
      this.fakeCall.set('ringing');
      navigator.vibrate?.([700, 500, 700, 500, 700, 500, 700, 500, 700]);
    }, CALL_DELAY_MS);
  }
  answer(): void {
    this.stopRingtone();
    navigator.vibrate?.(0);
    this.fakeCall.set('answered');
    this.callSeconds.set(0);
    this.callClock = setInterval(() => this.callSeconds.update((s) => s + 1), 1000);
  }
  endCall(): void {
    clearTimeout(this.callTimer);
    clearInterval(this.callClock);
    this.stopRingtone();
    if (this.fakeCall() !== 'off') navigator.vibrate?.(0);
    this.fakeCall.set('off');
  }
  callTime(): string {
    const s = this.callSeconds();
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  private startRingtone(delay: number): void {
    try {
      const context = new AudioContext();
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(context.destination);
      const oscillators = [440, 480].map((frequency) => {
        const oscillator = context.createOscillator();
        oscillator.frequency.value = frequency;
        oscillator.connect(gain);
        oscillator.start();
        return oscillator;
      });
      // Sonnerie classique : 1 s de tonalité, 2 s de silence, pendant 30 s.
      for (let t = delay; t < delay + 30; t += 3) {
        gain.gain.setValueAtTime(0.12, context.currentTime + t);
        gain.gain.setValueAtTime(0, context.currentTime + t + 1);
      }
      this.ring = {
        stop: () => {
          oscillators.forEach((oscillator) => oscillator.stop());
          void context.close();
        },
      };
    } catch {
      /* Pas de son disponible : l'écran d'appel et la vibration suffisent. */
    }
  }
  private stopRingtone(): void {
    this.ring?.stop();
    this.ring = undefined;
  }
}
