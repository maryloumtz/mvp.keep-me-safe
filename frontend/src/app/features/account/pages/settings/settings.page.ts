import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupportPage } from '../../data/support-page';
import { SupportShellComponent } from '../../components/support-shell.component';
import { Me, Profile } from '../../../../core/mvp/mvp.models';
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule, RouterLink, SupportShellComponent],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
})
export class SettingsPage extends SupportPage {
  readonly profiles = signal<Profile[]>([]);
  readonly notificationStatus = signal(
    'Notification' in window ? Notification.permission : 'unsupported',
  );
  readonly voiceAvailable = 'speechSynthesis' in window;
  voice = false;
  notifications = false;
  dirty = false;
  private profileId = '';
  readonly showLogout = signal(false);
  protected async load(): Promise<() => void> {
    const [me, profiles] = await Promise.all([
      this.api.get<Me>('/me'),
      this.api.get<Profile[]>('/profiles'),
    ]);
    return () => {
      this.api.me.set(me);
      this.profiles.set(profiles);
      if (!this.dirty || this.profileId !== me.id) {
        this.voice = me.preferences['voiceGuidance'] === true;
        this.notifications = me.preferences['notifications'] === true;
        try {
          const local = localStorage.getItem('keepmesafe.voice.enabled');
          if (local !== null) this.voice = local === 'true';
        } catch {
          /* Device preference is optional. */
        }
        this.dirty = false;
        this.profileId = me.id;
      }
      this.notificationStatus.set(
        'Notification' in window ? Notification.permission : 'unsupported',
      );
    };
  }
  blocked(): Profile[] {
    return this.profiles().filter((profile) => this.api.me()?.blockedIds.includes(profile.id));
  }
  save(): Promise<void> {
    return this.perform(async () => {
      const me = await this.api.patch<Me>('/me', {
        preferences: {
          ...this.api.me()?.preferences,
          voiceGuidance: this.voice,
          notifications: this.notifications,
        },
      });
      this.api.me.set(me);
      this.dirty = false;
      try {
        localStorage.setItem('keepmesafe.voice.enabled', String(this.voice));
      } catch {
        /* Server preference remains available. */
      }
      if (!this.voice && this.voiceAvailable) speechSynthesis.cancel();
      this.success.set(
        'Tes préférences sont enregistrées. Les permissions du navigateur restent nécessaires.',
      );
    });
  }
  async permission(): Promise<void> {
    if (!('Notification' in window)) {
      this.error.set('Ce navigateur ne prend pas en charge les notifications.');
      return;
    }
    try {
      this.notificationStatus.set(await Notification.requestPermission());
    } catch {
      this.error.set(
        'La permission n’a pas pu être demandée. Utilise les paramètres de ton navigateur.',
      );
    }
  }
  testVoice(): void {
    if (!this.voiceAvailable) return;
    try {
      speechSynthesis.cancel();
      const sentence = new SpeechSynthesisUtterance('Ton prochain trajet commence ici.');
      sentence.lang = 'fr-FR';
      sentence.onerror = () =>
        this.error.set('La lecture vocale est indisponible sur cet appareil.');
      speechSynthesis.speak(sentence);
    } catch {
      this.error.set('La synthèse vocale est indisponible.');
    }
  }
  unblock(profile: Profile): Promise<void> {
    return this.perform(async () => {
      await this.api.delete(`/blocks/${encodeURIComponent(profile.id)}`);
      await this.refresh();
      this.success.set(`${profile.name} n’est plus bloqué·e.`);
    });
  }
  logout(): Promise<void> {
    return this.perform(async () => {
      this.active = false;
      try {
        await this.api.logout();
        await this.router.navigate(['/login'], { replaceUrl: true });
      } catch (error) {
        this.active = true;
        throw error;
      }
    });
  }
  override ionViewWillLeave(): void {
    if (this.voiceAvailable) speechSynthesis.cancel();
    super.ionViewWillLeave();
  }
}
