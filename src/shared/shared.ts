import { Store } from '../core/store';
import { lang, t } from '../core/i18n/language';
import { duotone } from './duotone';
import { inject, Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Entry, money } from '../core/finance';
@Component({
  selector: 'ico',
  template: `@if (pair) {
    <svg width="100%" height="100%" fill="currentColor">
      <use [attr.href]="'/icons/phosphor.svg#' + name" />
    </svg>
  }`,
  host: { 'aria-hidden': 'true', '[class.duo]': 'pair', '[style.mask-image]': 'pair?null:mask' },
})
export class Icon {
  @Input({ required: true }) name = '';
  get pair() {
    return duotone.has(this.name);
  }
  get mask() {
    return 'url(/icons/' + this.name + '.svg)';
  }
}
@Component({
  selector: 'brand',
  template: '<span translate="no" dir="ltr">Cashatk<em>.</em></span>',
})
export class Brand {}
const icons: Record<string, string> = {
  food: 'utensils',
  housing: 'house',
  transport: 'car',
  shopping: 'shopping-bag',
  bills: 'lightbulb',
  freelance: 'briefcase-business',
  salary: 'banknote',
  health: 'heart-pulse',
  entertainment: 'clapperboard',
  education: 'graduation-cap',
};
export const categoryIcon = (name: string) =>
  Object.hasOwn(icons, name.toLowerCase()) ? icons[name.toLowerCase()] : 'tags';
@Component({
  selector: 'transaction-row',
  imports: [CommonModule, Icon],
  template: ` <button class="transaction" [id]="'row-' + row.id" (click)="edit.emit(row)">
    <span class="visually-hidden">{{ t('Edit') }} </span>
    <span class="avatar" [attr.data-group]="row.category | lowercase"
      ><ico [name]="icon(row.category)"
    /></span>
    <span class="description"
      ><b
        >{{ store.entryLabel(row) }}
        @if (row.recurring) {
          <ico class="repeat" name="repeat-2" [title]="t('Recurring')" /><span class="visually-hidden">{{
            t('Recurring')
          }}</span>
        }</b
      ><small>
        @if (row.name) {
          {{ t(row.category) }}
        }
        @if (row.recurring) {
          {{ row.name ? t('· Recurring') : t('Recurring') }}
        }
      </small></span
    >
    <span class="category-cell">{{ t(row.category) }}</span>
    <span class="date">{{
      row.day | date: (lang() === 'ar' ? 'd MMM' : 'MMM d') : undefined : lang()
    }}</span>
    <b dir="ltr" class="amount" [class.income-amount]="row.kind === 'income'"
      >{{ row.kind === 'income' ? '+' : '−' }}{{ money(row.amount) }}</b
    >
    <span class="visually-hidden"> {{ t('EGP') }}</span><ico name="chevron-right" />
  </button>`,
})
export class Transaction {
  store = inject(Store);
  readonly t = t;
  readonly lang = lang;
  @Input({ required: true }) row!: Entry;
  @Output() edit = new EventEmitter<Entry>();
  readonly icon = categoryIcon;
  readonly money = money;
}
@Component({
  selector: 'panel',
  template: `<div class="panel-title">
      <h2>{{ title }}</h2>
      <ng-content select="[action]" />
    </div>
    <ng-content />`,
})
export class Panel {
  @Input({ required: true }) title = '';
}
