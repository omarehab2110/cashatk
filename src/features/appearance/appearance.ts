import { ViewChange } from '../../core/transition';
import { lang, t } from '../../core/i18n/language';
import { Component, Injectable, inject, signal, computed } from '@angular/core';
import { Icon } from '../../shared/shared';

export const scenes = [
  { id: 'forest', label: 'Folio', accent: '#b63e20' },
  { id: 'sea', label: 'Blueprint', accent: '#204abe' },
  { id: 'sunset', label: 'Botanical', accent: '#446239' },
];
@Injectable({ providedIn: 'root' })
export class Appearance {
  private transition = inject(ViewChange);
  readonly scenes = scenes;
  readonly scene = signal(
    scenes.find((s) => s.id === localStorage.getItem('cashatk-scene')) ?? scenes[0],
  );
  private preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  readonly prefersStill = signal(this.preference.matches);
  readonly paused = signal(localStorage.getItem('cashatk-still') === 'true');
  readonly reduced = computed(() => this.prefersStill() || this.paused());
  constructor() {
    this.preference.addEventListener('change', (e) => this.prefersStill.set(e.matches));
  }
  async celebrate() {
    if (this.reduced()) return;
    try {
      const { default: confetti } = await import('canvas-confetti');
      const burst = confetti.create(undefined, { useWorker: false, resize: true });
      if (!this.reduced())
        await burst({
          particleCount: 60,
          ticks: 70,
          spread: 95,
          origin: { x: 0.58, y: 0.58 },
          colors: ['#18a07d', '#ffbf67', '#93dacf', '#a598ff', '#f77a66'],
          disableForReducedMotion: true,
          zIndex: 15,
        });
    } catch {
      /* Decorative effects never block saving. */
    }
  }
  select(s: (typeof scenes)[number]) {
    if (s === this.scene()) return;
    this.transition.reveal(() => this.scene.set(s));
    localStorage.setItem('cashatk-scene', s.id);
  }
  toggle() {
    this.paused.update((value) => !value);
    document.documentElement.classList.toggle('no-motion', this.paused());
    localStorage.setItem('cashatk-still', String(this.paused()));
  }
}
@Component({
  selector: 'scene-picker',
  imports: [Icon],
  template: ` <div class="scene-title">
      <span>{{ t('Workspace') }}</span><b>{{ t(style.scene().label) }}</b>
    </div>
    <div class="swatches" role="group" [attr.aria-label]="t('Workspace scene')">
      @for (s of style.scenes; track s.id) {
        <button
          [attr.aria-label]="t(s.label)"
          [title]="t(s.label)"
          [attr.aria-pressed]="style.scene() === s"
          (click)="style.select(s)"
        >
          <span class="landscape" [class]="s.id"></span>
          @if (style.scene() === s) {
            <ico name="check" />
          }
        </button>
      }
    </div>
    <button
      class="motion-switch"
      role="switch"
      [attr.aria-label]="style.prefersStill() ? t('Reduced motion') : t('Animations')"
      [attr.aria-checked]="!style.reduced()"
      [disabled]="style.prefersStill()"
      (click)="style.toggle()"
    >
      <ico name="sparkles" />{{ style.prefersStill() ? t('Reduced motion') : t('Animations')
      }}<span></span>
    </button>`,
})
export class ScenePicker {
  readonly t = t;
  readonly lang = lang;
  style = inject(Appearance);
}
