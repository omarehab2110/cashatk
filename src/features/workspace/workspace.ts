import { LanguageSwitch, lang, t } from '../../core/i18n/language';
import { Assistant } from '../assistant/assistant';
import { Dashboard } from '../dashboard/dashboard';
import { Reports } from '../reports/reports';
import { QuickSearch } from '../search/search';
import { ScenePicker } from '../appearance/appearance';
import { Component, HostListener, inject, Input, signal, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, ActivatedRoute } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Entry, Kind, currentMonth, money, shift, sum } from '../../core/finance';
import { Store, message } from '../../core/store';
import { Brand, Icon, Transaction, Panel, categoryIcon } from '../../shared/shared';
import { Editor } from '../editor/editor';

export const pages = [
  { name: 'Dashboard', path: 'dashboard', icon: 'layout-dashboard' },
  { name: 'Expenses', path: 'expenses', icon: 'credit-card' },
  { name: 'Income', path: 'income', icon: 'banknote' },
  { name: 'Budgets', path: 'budgets', icon: 'wallet' },
  { name: 'Goals', path: 'goals', icon: 'target' },
  { name: 'Reports', path: 'reports', icon: 'chart-no-axes-combined' },
];
@Component({
  imports: [
    LanguageSwitch,
    CommonModule,
    Assistant,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    MatProgressBarModule,
    Icon,
    Brand,
    Transaction,
    Panel,
    Editor,
    Dashboard,
    Reports,
    QuickSearch,
    ScenePicker,
  ],
  templateUrl: 'workspace.html',
})
export class Workspace {
  readonly t = t;
  readonly lang = lang;
  @Input({ required: true }) page!: (typeof pages)[number];
  @Input() id?: string;
  @Input() q = '';
  @Input() category = '';
  @Input() type = '';
  @Input() sort = '';
  sortBy(field: 'day' | 'amount') {
    this.filter(
      'sort',
      this.sort === field + '-desc' || (!this.sort && field === 'day')
        ? field + '-asc'
        : field + '-desc',
    );
  }
  sortIcon(field: string) {
    const value = this.sort || 'day-desc';
    return value.startsWith(field)
      ? value.endsWith('-asc')
        ? 'arrow-up'
        : 'arrow-down'
      : 'arrow-down-up';
  }
  @ViewChild('picker') picker!: ElementRef<HTMLDialogElement>;
  @ViewChild('logoutDialog') logoutDialog!: ElementRef<HTMLDialogElement>;
  @ViewChild(QuickSearch) search!: QuickSearch;
  @ViewChild('customize') customize!: ElementRef<HTMLDialogElement>;
  store = inject(Store);
  @HostListener('document:keydown', ['$event'])
  shortcut(event: KeyboardEvent) {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === 'k' &&
      !document.querySelector('dialog[open]')
    ) {
      event.preventDefault();
      this.search.open();
    }
  }
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  user = this.store.state()!.user;
  pages = pages;
  money = money;
  sum = sum;
  icon = categoryIcon;
  report = this.store.report;
  month = this.store.month;
  entry = signal<Entry | null>(null);
  year = Number(this.month().slice(0, 4));
  months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
  current = currentMonth;
  initials = this.user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();
  logoutError = signal('');
  ngAfterViewInit() {
    if (!this.id) window.scrollTo(0, 0);
  }
  get path() {
    return this.page.path;
  }
  get kind(): Kind {
    return this.path === 'income'
      ? 'income'
      : this.path === 'budgets'
        ? 'budget'
        : this.path === 'goals'
          ? 'goal'
          : 'expense';
  }
  get rows() {
    const q = (this.q ?? '').trim().toLowerCase();
    const rows = this.report().transactions.filter(
      (e) =>
        e.kind === this.kind &&
        (!this.category || e.category.toLowerCase() === this.category.toLowerCase()) &&
        (!this.type || this.type !== 'recurring' || e.recurring) &&
        (e.name + ' ' + e.category + ' ' + t(e.category) + ' ' + this.store.displayName(e.name))
          .toLowerCase()
          .includes(q),
    );
    if (this.sort === 'day-asc') return rows.reverse();
    if (this.sort === 'amount-desc') return rows.sort((a, b) => b.amount - a.amount);
    if (this.sort === 'amount-asc') return rows.sort((a, b) => a.amount - b.amount);
    return rows;
  }
  get options() {
    return [
      ...new Set(
        this.report()
          .transactions.filter((r) => r.kind === this.kind)
          .map((r) => r.category),
      ),
    ];
  }
  ngOnChanges() {
    if (!this.page) return;
    if (this.route.snapshot.routeConfig?.path?.includes(':id')) {
      const row = this.store.state()?.entries.find((r) => r.id === Number(this.id));
      if (
        row &&
        (this.path === 'dashboard' ||
          row.kind === this.kind ||
          (this.path === 'goals' && row.kind === 'contribution'))
      ) {
        this.entry.set(row);
        if ((row.kind !== 'goal' && row.kind !== 'contribution') || row.day.slice(0, 7) > this.month())
          this.store.select(row.day.slice(0, 7));
      } else {
        this.store.notify('Entry unavailable');
        this.close();
      }
    }
  }
  filter(key: string, value: string) {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  step(by: number) {
    this.select(shift(this.month(), by));
  }
  select(value: string) {
    this.store.select(value);
    if (this.category) this.filter('category', '');
    this.picker.nativeElement.close();
  }
  openPicker() {
    this.year = +this.month().slice(0, 4);
    this.picker.nativeElement.showModal();
  }
  add(kind: Kind = this.kind, category = '', goal: number | null = null) {
    this.entry.set({ kind, category, goal, name: '', amount: 0, day: '', id: 0, recurring: false });
  }
  edit(row: Entry) {
    this.router.navigate(['/', this.path, 'edit', row.id], {
      queryParamsHandling: 'preserve',
      state: { scroll: window.scrollY },
    });
  }
  close() {
    this.entry.set(null);
    if (this.id) {
      const scroll = history.state?.scroll;
      this.router
        .navigate(['/', this.path], { queryParamsHandling: 'preserve', replaceUrl: true })
        .then(() => {
          if (typeof scroll === 'number')
            requestAnimationFrame(() => {
              window.scrollTo(0, scroll);
              document.getElementById('row-' + Number(this.id))?.focus({ preventScroll: true });
            });
        });
    }
  }
  async logout() {
    try {
      await this.store.logout();
      this.logoutDialog.nativeElement.close();
      await this.router.navigateByUrl('/login');
    } catch (e) {
      this.logoutError.set(message(e));
    }
  }
  print() {
    window.print();
  }
}
