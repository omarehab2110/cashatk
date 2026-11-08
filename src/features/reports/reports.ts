import { lang, t } from '../../core/i18n/language';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Store } from '../../core/store';
import { Panel } from '../../shared/shared';
import { money } from '../../core/finance';

@Component({
  selector: 'cash-reports',
  imports: [Panel, RouterLink, MatProgressBarModule],
  templateUrl: 'reports.html',
})
export class Reports {
  readonly t = t;
  readonly lang = lang;
  store = inject(Store);
  report = this.store.report;
  money = money;
  goalTotal = computed(() => this.report().goals.reduce((n, g) => n + g.saved, 0));
}
