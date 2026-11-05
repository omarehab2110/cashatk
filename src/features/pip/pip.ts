import { lang, t } from '../../core/i18n/language';
import { Component, ElementRef, ViewChild, computed, input, signal } from '@angular/core';
import { Icon } from '../../shared/shared';
import { cashStatus, money } from '../../core/finance';

@Component({
  selector: 'pip-art',
  host: { 'aria-hidden': 'true', '[attr.data-mood]': 'mood()' },
  template: `@for (pose of [mood()]; track pose) {
    <i [attr.data-pose]="pose"></i>
  }`,
})
export class PipArt {
  mood = input.required<string>();
}

@Component({
  selector: 'cash-preview',
  imports: [PipArt, Icon],
  template: ` <dialog #dialog class="forecast" aria-labelledby="preview-title">
    <div class="between">
      <h2 id="preview-title">{{ t('What if I spent…') }}</h2>
      <button class="icon" [attr.aria-label]="t('Close preview')" (click)="dialog.close()">
        <ico name="x" />
      </button>
    </div>
    <p>
      {{ example() ? t('Example income') : t('Monthly income') }} {{ t('· EGP') }} {{ money(income()) }}
    </p>
    <section class="pip-result" [attr.data-mood]="status().mood">
      <pip-art [mood]="status().mood" />
      <div aria-live="polite">
        <small>{{ t('Projected net cash flow') }}</small>
        <strong
          >{{ t('EGP') }} <bdi dir="ltr">{{ money(income() - spending()) }}</bdi></strong
        >
        <b class="cash-badge"
          ><ico [name]="status().icon" />{{ t(status().label) }} · {{ t(status().detail) }}</b
        >
      </div>
    </section>
    <label class="forecast-label"
      ><span class="between"
        >{{ t('Total monthly expenses') }} <b>{{ t('EGP') }} {{ money(spending()) }}</b></span
      >
      <input
        #what
        type="range"
        min="0"
        [max]="maximum()"
        [step]="step()"
        [value]="spending()"
        [attr.aria-valuetext]="t('EGP') + ' ' + money(spending())"
        (input)="spending.set(what.valueAsNumber)"
    /></label>
    <div class="between slider-ends">
      <small>0</small><small>{{ money(maximum()) }}</small>
    </div>
    <p>
      {{
        t(
          'Pip reacts to the share of income left after expenses. This preview won’t change your records.'
        )
      }}
    </p>
    <div class="states" role="group" [attr.aria-label]="t('Try a balance range')">
      @for (state of examples; track state.mood) {
        <button (click)="simulate(state.ratio)" [attr.aria-pressed]="state.mood === status().mood">
          <pip-art [mood]="state.mood" /><b>{{ t(state.label) }}</b
          ><small>{{ t(state.range) }}</small>
        </button>
      }
    </div>
    <div class="between preview-end">
      <button class="text" (click)="reset()">{{ t('Reset preview') }}</button>
      <button class="primary" (click)="dialog.close()">{{ t('Done') }}</button>
    </div>
  </dialog>`,
})
export class CashPreview {
  readonly t = t;
  readonly lang = lang;
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;
  money = money;
  earned = input.required<number>();
  spent = input.required<number>();
  example = computed(() => !this.earned());
  income = computed(() => this.earned() || 1000000);
  maximum = computed(() => Math.max(Math.ceil(this.income() * 1.25), this.spent()));
  step = computed(() => Math.max(1, Math.floor(this.income() / 200)));
  spending = signal(0);
  status = computed(() => cashStatus(this.income(), this.spending()));
  examples = [
    { mood: 'high', label: 'Strong', range: '50% or more', ratio: 0.35 },
    { mood: 'steady', label: 'On track', range: '20% to <50%', ratio: 0.65 },
    { mood: 'low', label: 'Low', range: '0% to <20%', ratio: 0.91 },
    { mood: 'negative', label: 'Shortfall', range: 'Below 0%', ratio: 1.12 },
  ];
  simulate(ratio: number) {
    this.spending.set(Math.round(this.income() * ratio));
  }
  reset() {
    this.spending.set(this.example() ? this.income() * 0.4 : this.spent());
  }
  open() {
    this.reset();
    this.dialog.nativeElement.showModal();
  }
}
