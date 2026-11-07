import { lang, t } from '../../core/i18n/language';
import { Component, computed, inject, output, signal, linkedSignal } from '@angular/core';
import { PercentPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Store } from '../../core/store';

import { Icon, Panel, Transaction, categoryIcon } from '../../shared/shared';
import { PipArt, CashPreview } from '../pip/pip';
import { FinanceChart } from '../../shared/chart';
import { Entry, Kind, cashStatus, money } from '../../core/finance';

@Component({
  selector: 'cash-dashboard',
  imports: [
    PercentPipe,
    RouterLink,
    MatProgressBarModule,
    Icon,
    Panel,
    Transaction,
    PipArt,
    CashPreview,
    FinanceChart,
  ],
  templateUrl: 'dashboard.html',
})
export class Dashboard {
  readonly t = t;
  readonly lang = lang;
  private router = inject(Router);

  store = inject(Store);
  report = this.store.report;
  edit = output<Entry>();
  create = output<Kind>();
  money = money;
  icon = categoryIcon;
  bars = signal(false);
  ringIndex = linkedSignal({ source: this.report, computation: () => -1 });
  selectedSlice = computed(() => this.report().breakdown[this.ringIndex()]);
  status = computed(() => cashStatus(this.report().income, this.report().spent));
  showExpenses(category: string) {
    this.router.navigate(['/expenses'], { queryParams: { category } });
  }
}
