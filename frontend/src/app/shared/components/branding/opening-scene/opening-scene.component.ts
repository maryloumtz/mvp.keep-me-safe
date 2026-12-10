import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { AnimatedLogoComponent } from '../animated-logo/animated-logo.component';
import { MascotActorComponent } from '../mascot-actor/mascot-actor.component';
import { OpeningState } from './opening-state';
import {
  OPENING,
  OpeningPhase,
  Point,
  SceneSize,
  TrailPoint,
  bezier,
  clamp,
  frameAt,
  smooth,
  trimTrail,
  mascotAt,
  blockProgress,
} from './opening-choreography';

@Component({
  selector: 'app-opening-scene',
  standalone: true,
  imports: [AnimatedLogoComponent, MascotActorComponent],
  templateUrl: './opening-scene.component.html',
  styleUrl: './opening-scene.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class OpeningSceneComponent implements AfterViewInit {
  readonly surface = input.required<HTMLElement>();
  readonly state = inject(OpeningState);
  private readonly zone = inject(NgZone);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly stage = viewChild.required<ElementRef<HTMLDivElement>>('stage');
  private readonly logoBox = viewChild.required<ElementRef<HTMLDivElement>>('logoBox');
  private readonly mascot = viewChild.required<unknown, ElementRef<HTMLElement>>('mascot', {
    read: ElementRef,
  });
  private blocks: HTMLElement[] = [];
  private readonly logoInk = viewChild.required<ElementRef<HTMLDivElement>>('logoInk');
  private context?: CanvasRenderingContext2D;
  private sprite?: HTMLCanvasElement;
  private frame = 0;
  private elapsed = 0;
  private previous: number | undefined;
  private history: TrailPoint[] = [];
  private size: SceneSize = { width: 1, height: 1, logo: { left: 0, top: 0, width: 1, height: 1 } };
  private phase: OpeningPhase | 'off' = 'off';
  private reduced = false;
  private readonly media = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly events = new AbortController();
  private observer?: ResizeObserver;
  private contentObserver?: ResizeObserver;
  private observedContent: Element | null = null;
  private restPoint: Point | null = null;
  private core = '';
  private warm = '';

  constructor() {
    effect(() => {
      this.state.run();
      untracked(() => {
        if (this.context) this.restart();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      this.events.abort();
      this.observer?.disconnect();
      this.contentObserver?.disconnect();
      this.surface().style.transform = '';
      this.surface().style.visibility = '';
    });
  }
  ngAfterViewInit(): void {
    this.context = this.canvas().nativeElement.getContext('2d') ?? undefined;
    if (!this.context) {
      this.state.uncover();
      return;
    }
    this.makeSprite();
    this.zone.runOutsideAngular(() => {
      this.observer = new ResizeObserver(() => {
        this.measure();
        this.kick();
      });
      this.observer.observe(this.host.nativeElement);
      // Les erreurs de validation déplacent le champ sans redimensionner le viewport.
      // Une notification suffit même quand la boucle s'arrête en mouvement réduit.
      this.contentObserver = new ResizeObserver(() => this.kick());
      document.addEventListener(
        'visibilitychange',
        () => {
          cancelAnimationFrame(this.frame);
          this.frame = 0;
          this.previous = undefined;
          if (!document.hidden) this.kick();
        },
        { signal: this.events.signal },
      );
      document.addEventListener('focusin', () => this.kick(), { signal: this.events.signal });
      document.addEventListener('focusout', () => this.kick(), { signal: this.events.signal });
      document.addEventListener('scroll', () => this.kick(), {
        capture: true,
        passive: true,
        signal: this.events.signal,
      });
      this.media.addEventListener(
        'change',
        () => {
          this.reduced = this.media.matches;
          if (this.reduced && this.state.covered()) {
            this.elapsed = OPENING.calm;
            this.history = [];
          }
          this.kick();
        },
        { signal: this.events.signal },
      );
      this.restart();
    });
  }
  private restart(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.previous = undefined;
    this.history = [];
    this.restPoint = null;
    this.reduced = this.media.matches;
    this.phase = 'off';
    this.elapsed = this.state.mode === 'opening' ? 0 : OPENING.restAt;
    this.stage().nativeElement.style.display = this.state.mode === 'opening' ? 'block' : 'none';
    this.surface().style.transform = '';
    this.surface().style.visibility = this.state.mode === 'opening' ? 'hidden' : '';
    this.mascot().nativeElement.style.visibility = 'hidden';
    this.blocks = [];
    this.contentObserver?.disconnect();
    this.observedContent = null;
    this.logoInk().nativeElement.style.opacity = '0';
    this.measure();
    this.context?.clearRect(0, 0, this.size.width, this.size.height);
    this.zone.runOutsideAngular(() => this.kick());
  }
  private kick(): void {
    if (this.frame || document.hidden || this.state.mode === 'off') return;
    this.frame = requestAnimationFrame((now) => this.tick(now));
  }
  private measure(): void {
    if (!this.context) return;
    const rect = this.host.nativeElement.getBoundingClientRect();
    const width = Math.max(1, rect.width),
      height = Math.max(1, rect.height);
    const logo = this.logoBox().nativeElement.getBoundingClientRect();
    this.size = {
      width,
      height,
      logo: {
        left: (width - logo.width) / 2,
        top: (height - logo.height) / 2,
        width: logo.width,
        height: logo.height,
      },
    };
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = this.canvas().nativeElement;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.history = [];
    this.restPoint = null;
  }
  private makeSprite(): void {
    const styles = getComputedStyle(this.host.nativeElement);
    this.core = styles.getPropertyValue('--energy-core').trim();
    this.warm = styles.getPropertyValue('--energy-warm').trim();
    const sprite = document.createElement('canvas');
    sprite.width = 80;
    sprite.height = 80;
    const context = sprite.getContext('2d');
    if (!context) return;
    const gradient = context.createRadialGradient(40, 40, 0, 40, 40, 32);
    gradient.addColorStop(0, this.core);
    gradient.addColorStop(0.12, styles.getPropertyValue('--energy-glow').trim());
    gradient.addColorStop(1, styles.getPropertyValue('--energy-clear').trim());
    context.fillStyle = gradient;
    context.fillRect(0, 0, 80, 80);
    this.sprite = sprite;
  }
  private tick(now: number): void {
    this.frame = 0;
    if (!this.context || this.state.mode === 'off') return;
    const dt = this.previous === undefined ? 0 : Math.min(now - this.previous, 50);
    this.previous = now;
    const before = this.elapsed;
    this.elapsed += dt;
    if (!this.state.ready) this.elapsed = Math.min(this.elapsed, OPENING.turnAt - 0.01);
    if (this.reduced) {
      this.renderReduced();
      return;
    }
    const view = frameAt(this.elapsed, this.size);
    if (view.phase === 'rest') {
      this.finishCover();
      this.setPhase('rest');
      this.drawRest();
      this.kick();
      return;
    }
    this.context.clearRect(0, 0, this.size.width, this.size.height);
    this.setPhase(view.phase);
    const ink = this.logoInk().nativeElement;
    ink.style.opacity = String(view.logoOpacity);
    ink.style.clipPath = `inset(0 ${view.erase * 100}% 0 0)`;
    ink.style.filter = `blur(${(1 - view.logoOpacity) * 5}px)`;
    // Le fond est hors de la scène : seul le logo glisse sous le geste de la mascotte.
    this.stage().nativeElement.style.transform = `translate3d(${view.shift}px,0,0)`;
    this.renderBlocks(this.elapsed);
    this.drawMascot(this.elapsed);
    for (let t = before + 4; t < this.elapsed; t += 4) this.record(t);
    const point = this.position(this.elapsed);
    if (point) this.history.push({ ...point, time: this.elapsed });
    this.history = trimTrail(this.history, this.elapsed);
    this.drawTrail();
    if (point) this.drawPoint(point, 1);
    if (this.elapsed >= OPENING.settleAt) this.finishCover();
    this.kick();
  }
  private position(time: number): Point | null {
    if (time >= OPENING.settleAt) {
      const target = this.target();
      if (!target) return null;
      return bezier(
        { x: -35, y: this.size.height * 0.32 },
        { x: this.size.width * 0.12, y: target.y + 35 },
        { x: target.x - 24, y: target.y },
        { ...target },
        smooth((time - OPENING.settleAt) / OPENING.settle),
      );
    }
    return frameAt(time, this.size).point;
  }
  private record(time: number): void {
    const p = this.position(time);
    if (p) this.history.push({ ...p, time });
  }
  private drawTrail(): void {
    const ctx = this.context!;
    let travelled = 0;
    for (let i = this.history.length - 1; i > 0; i--) {
      const a = this.history[i - 1],
        b = this.history[i];
      travelled += Math.hypot(a.x - b.x, a.y - b.y);
      const alpha =
        clamp(1 - travelled / OPENING.trailLength) *
        clamp(1 - (this.elapsed - b.time) / OPENING.trailLife);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineCap = 'round';
      ctx.strokeStyle = this.warm;
      ctx.lineWidth = 5;
      ctx.globalAlpha = alpha * 0.12;
      ctx.stroke();
      ctx.strokeStyle = this.core;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = alpha * 0.85;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  private drawPoint(point: Point, strength: number): void {
    const ctx = this.context!;
    ctx.globalAlpha = 0.6 * strength;
    if (this.sprite) ctx.drawImage(this.sprite, point.x - 28, point.y - 28, 56, 56);
    ctx.globalAlpha = strength;
    ctx.fillStyle = this.core;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  private target(): Point | null {
    const anchor = this.state.anchor;
    if (!anchor?.isConnected) return null;
    const r = anchor.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  private drawRest(): void {
    this.drawMascot(OPENING.restAt);
    const ctx = this.context!;
    if (this.restPoint) ctx.clearRect(this.restPoint.x - 32, this.restPoint.y - 32, 64, 64);
    else ctx.clearRect(0, 0, this.size.width, this.size.height);
    const target = this.target();
    this.restPoint = target;
    if (target)
      this.drawPoint(
        target,
        this.reduced ? 1 : 0.84 + 0.12 * Math.sin((this.elapsed / 3200) * Math.PI * 2),
      );
  }
  private renderReduced(): void {
    this.context!.clearRect(0, 0, this.size.width, this.size.height);
    this.stage().nativeElement.style.transform = '';
    this.mascot().nativeElement.style.visibility = 'hidden';
    const ink = this.logoInk().nativeElement;
    ink.style.filter = '';
    ink.style.clipPath = '';
    if (
      this.state.mode === 'opening' &&
      (this.elapsed < OPENING.calm + OPENING.hold || !this.state.ready)
    ) {
      this.renderBlocks(0);
      ink.style.opacity = this.elapsed < OPENING.calm ? '0' : '1';
      this.setPhase(this.elapsed < OPENING.calm ? 'calm' : 'hold');
      this.kick();
    } else {
      // Une préférence modifiée après l'ouverture ne doit jamais rejouer la transition.
      this.elapsed = Math.max(this.elapsed, OPENING.restAt);
      this.finishCover();
      this.setPhase('rest');
      this.drawRest();
      this.previous = undefined;
    }
  }
  private finishCover(): void {
    this.stage().nativeElement.style.display = 'none';
    this.surface().style.transform = '';
    this.renderBlocks(OPENING.restAt);
    if (this.state.covered()) this.zone.run(() => this.state.uncover());
  }
  private renderBlocks(time: number): void {
    if (!this.blocks.length || !this.blocks[0].isConnected)
      this.blocks = Array.from(this.surface().querySelectorAll<HTMLElement>('.login-reveal-block'));
    this.surface().style.visibility = time < OPENING.pullAt ? 'hidden' : '';
    this.blocks.forEach((block, index) => {
      const p = blockProgress(time, index);
      block.style.opacity = String(p);
      block.style.transform = p === 1 ? '' : `translate3d(${(1 - p) * 12}px,${(1 - p) * 16}px,0)`;
    });
  }
  private drawMascot(time: number): void {
    const actor = this.mascot().nativeElement;
    const anchor = this.state.mascotAnchor;
    if (!anchor?.isConnected) {
      actor.style.visibility = 'hidden';
      return;
    }
    const content = anchor.closest('.login-content');
    if (content && content !== this.observedContent) {
      this.contentObserver?.disconnect();
      this.contentObserver?.observe(content);
      this.observedContent = content;
    }
    const r = anchor.getBoundingClientRect();
    const pose = mascotAt(time, this.size, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    actor.style.visibility = pose.visible ? 'visible' : 'hidden';
    actor.style.width = `${pose.size}px`;
    const focused = !this.reduced && time >= OPENING.restAt;
    const lean = focused
      ? document.activeElement?.id === 'demo-email'
        ? -4
        : document.activeElement?.id === 'demo-password'
          ? 4
          : 0
      : 0;
    actor.style.transform = `translate3d(${pose.x - pose.size / 2}px,${pose.y - (pose.size * 297) / 208}px,0) rotate(${pose.roll + lean}deg)`;
    actor.style.setProperty('--mascot-arm', `${pose.arm}deg`);
    actor.style.setProperty('--mascot-front', String(pose.front));
    actor.style.setProperty('--mascot-width', String(pose.bodyScale));
    actor.style.setProperty('--mascot-height', String(pose.stretch));
    actor.style.setProperty('--mascot-eyes', String(pose.eyes));
    actor.style.setProperty('--mascot-face-x', `${pose.faceX}%`);
    actor.style.setProperty('--mascot-face-width', String(pose.faceScale));
    actor.style.setProperty('--mascot-blink', String(pose.blink));
    actor.style.setProperty('--mascot-shadow', String(pose.shadow));
    actor.style.setProperty('--mascot-light', `${pose.volumeX}%`);
    actor.style.setProperty('--mascot-depth', String(pose.depth));
    actor.dataset['facing'] = pose.turn >= 90 && pose.turn < 270 ? 'back' : 'front';
  }
  private setPhase(phase: OpeningPhase): void {
    if (this.phase !== phase) {
      this.phase = phase;
      this.zone.run(() => this.state.phase.set(phase));
    }
  }
}
