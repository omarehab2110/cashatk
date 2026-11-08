import { lang, t } from '../../core/i18n/language';
import {
  Component,
  ElementRef,
  ViewChild,
  computed,
  input,
  inject,
  signal,
  output,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { Icon, categoryIcon } from '../../shared/shared';
import { Store } from '../../core/store';
import { Kind, money, Entry } from '../../core/finance';

interface Result {
  name: string;
  icon: string;
  detail: string;
  page?: string;
  action?: Kind;
  row?: Entry;
}
@Component({
  selector: 'quick-search',
  imports: [Icon, DatePipe],
  template: ` <button
      class="find"
      aria-keyshortcuts="Control+k Meta+k"
      aria-haspopup="dialog"
      (click)="open()"
    >
      <ico name="search" /><span>{{ t('Search') }}&ngsp;</span><kbd>{{ shortcut }}</kbd>
    </button>
    <dialog
      #dialog
      class="command"
      (close)="opened.set(dialog.open)"
      [attr.aria-label]="t('Search Cashatk')"
    >
      <div class="search-bar">
        <ico name="search" />
        <input
          autofocus
          #field
          role="combobox"
          aria-controls="choices"
          aria-expanded="true"
          aria-autocomplete="list"
          [attr.aria-label]="t('Find a page, action or transaction')"
          autocomplete="off"
          [placeholder]="t('Search pages, actions or transactions…')"
          [value]="query()"
          (input)="change(field.value)"
          [attr.aria-activedescendant]="results().length ? 'choice-' + active() : null"
          (keydown)="navigate($event)"
        />
        <button class="icon" [attr.aria-label]="t('Close search')" (click)="dialog.close()">
          <ico name="x" />
        </button>
      </div>
      <div class="choices" id="choices" role="listbox" [attr.aria-label]="t('Results')">
        @for (choice of results(); track $index) {
          <button
            type="button"
            role="option"
            tabindex="-1"
            [id]="'choice-' + $index"
            [attr.aria-selected]="$index === active()"
            (pointermove)="active.set($index)"
            (click)="choose(choice)"
          >
            <ico [name]="choice.icon" /><span
              >{{ choice.row ? store.entryLabel(choice.row) : t(choice.name) }}
              @if (choice.row) {
                <small
                  >{{ t(choice.row.category) }} ·
                  {{ choice.row.day | date: 'mediumDate' : undefined : lang() }}</small
                >
              }</span
            ><small>{{ t(choice.detail) }}</small>
          </button>
        } @empty {
          @if (opened()) {
            <p class="empty">{{ t('No results. Try a category, name or page.') }}</p>
          }
        }
      </div>
      <div class="keys">
        <span>{{ t('↑ ↓ Navigate') }}</span
        ><span>{{ t('Enter Open') }}</span
        ><span>{{ t('Esc Close') }}</span>
      </div>
    </dialog>`,
})
export class QuickSearch {
  readonly t = t;
  readonly lang = lang;
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('field') field!: ElementRef<HTMLInputElement>;
  pages = input.required<{ name: string; path: string; icon: string }[]>();
  create = output<Kind>();
  shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  opened = signal(false);
  query = signal('');
  active = signal(0);
  private router = inject(Router);
  store = inject(Store);
  private actions: Result[] = [
    { name: 'Add expense', action: 'expense', icon: 'credit-card', detail: 'Action' },
    { name: 'Add income', action: 'income', icon: 'banknote', detail: 'Action' },
    { name: 'Create budget', action: 'budget', icon: 'wallet', detail: 'Action' },
    { name: 'Create goal', action: 'goal', icon: 'target', detail: 'Action' },
  ];
  results = computed<Result[]>(() => {
    if (!this.opened()) return [];
    const term = this.query().trim().toLowerCase();
    const links = this.pages().map((p) => ({ ...p, page: p.path, detail: 'Page' }));
    const shortcuts = [...this.actions, ...links].filter((o) =>
      (o.name + ' ' + t(o.name)).toLowerCase().includes(term),
    );
    if (!term) return shortcuts;
    const matches = (this.store.state()?.entries ?? [])
      .filter(
        (r) =>
          ['expense', 'income'].includes(r.kind) &&
          (
            r.name +
            ' ' +
            this.store.displayName(r.name) +
            ' ' +
            t(r.category) +
            ' ' +
            r.category +
            ' ' +
            r.day
          )
            .toLowerCase()
            .includes(term),
      )
      .slice(0, 20)
      .map((row) => ({
        name: row.name,
        icon: categoryIcon(row.category),
        detail: (row.kind === 'income' ? '+' : '−') + money(row.amount) + ' ' + t('EGP'),
        row,
      }));
    return [...shortcuts, ...matches];
  });
  open() {
    this.opened.set(true);
    this.change('');
    this.dialog.nativeElement.showModal();
    this.field.nativeElement.focus();
  }
  change(value: string) {
    this.query.set(value);
    this.active.set(0);
    this.dialog.nativeElement.querySelector('.choices')!.scrollTop = 0;
  }
  navigate(event: KeyboardEvent) {
    const n = this.results().length;
    if (!n) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      this.choose(this.results()[this.active()]);
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    this.active.update((i) => (i + (event.key === 'ArrowDown' ? 1 : n - 1)) % n);
    document.getElementById('choice-' + this.active())?.scrollIntoView({ block: 'nearest' });
  }
  choose(result: Result) {
    this.dialog.nativeElement.close();
    if (result.row)
      this.router.navigate([
        '/',
        result.row.kind === 'income' ? 'income' : 'expenses',
        'edit',
        result.row.id,
      ]);
    else if (result.action) this.create.emit(result.action);
    else this.router.navigate(['/', result.page]);
  }
}
