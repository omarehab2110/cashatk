import { lang, t } from '../../core/i18n/language';
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  Input,
  Output,
  EventEmitter,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Entry, cents, money, currentMonth, today, sum } from '../../core/finance';
import { DatePipe } from '@angular/common';
import { Icon } from '../../shared/shared';
import { Store, message } from '../../core/store';
@Component({
  selector: 'entry-editor',
  imports: [ReactiveFormsModule, MatCheckboxModule, Icon, DatePipe],
  templateUrl: 'editor.html',
})
export class Editor implements AfterViewInit {
  readonly t = t;
  readonly lang = lang;
  @Input({ required: true }) entry!: Entry;
  @Output() done = new EventEmitter<void>();
  @ViewChild('modal') modal!: ElementRef<HTMLDialogElement>;
  store = inject(Store);
  money = money;
  busy = signal(false);
  error = signal('');
  confirm: '' | 'discard' | 'delete' = '';
  categories: string[] = [];
  title = '';
  goalName = '';
  form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/.*\S.*/), Validators.maxLength(64)]],
    amount: ['', [(control: AbstractControl) => (cents(control.value) ? null : { amount: true })]],
    category: ['', Validators.required],
    custom: ['', [Validators.required, Validators.pattern(/.*\S.*/), Validators.maxLength(32)]],
    day: ['', [Validators.required, Validators.pattern(/^(19|20)\d\d-\d\d-\d\d$/)]],
    recurring: [false],
  });
  f = this.form.controls;
  get impact() {
    const value = this.form.getRawValue();
    const amount = cents(value.amount);
    const category = (value.category === '__new__' ? value.custom : value.category).trim();
    if (!amount || !this.f.day.valid) return null;
    const others = this.store.state()!.entries.filter((e) => e.id !== this.entry.id);
    if (this.entry.kind === 'contribution') {
      const target = others.find((e) => e.id === this.entry.goal);
      if (!target) return null;
      const available = target.amount - sum(others.filter((e) => e.goal === target.id));
      return { label: t('Goal remaining'), left: available - amount, limit: target.amount, goal: true };
    }
    if (this.entry.kind !== 'expense' || !category) return null;
    const matches = others.filter(
      (e) =>
        e.day.startsWith(value.day.slice(0, 7)) && e.category.toLowerCase() === category.toLowerCase(),
    );
    const limit = matches.find((e) => e.kind === 'budget')?.amount;
    if (!limit) return null;
    const left = limit - sum(matches.filter((e) => e.kind === 'expense')) - amount;
    return { label: t(category) + ' ' + t('budget after this expense'), left, limit, goal: false };
  }
  ngOnInit() {
    const e = this.entry,
      m = this.store.month();
    this.title =
      (e.id ? 'Edit ' : e.kind === 'goal' || e.kind === 'budget' ? 'Create ' : 'Add ') + e.kind;
    const income = e.kind === 'income';
    this.categories = [
      ...new Set([
        ...(income
          ? ['Salary', 'Freelance', 'Gift', 'Other']
          : [
              'Food',
              'Transport',
              'Housing',
              'Shopping',
              'Bills',
              'Entertainment',
              'Education',
              'Health',
              'Other',
            ]),
        ...this.store
          .state()!
          .entries.filter((r) => (income ? r.kind === 'income' : ['expense', 'budget'].includes(r.kind)))
          .map((r) => r.category),
      ]),
    ];
    const target = this.store.state()!.entries.find((r) => r.id === e.goal);
    this.goalName = target?.name ?? '';
    let day = e.day || (m === currentMonth() ? today() : m + '-01');
    if (target && day < target.day) day = target.day;
    if (e.kind === 'expense') this.f.name.setValidators(Validators.maxLength(64));
    this.form.patchValue({
      name: this.store.displayName(e.name),
      amount: e.amount ? moneyRaw(e.amount) : '',
      category: e.category,
      day,
      recurring: e.recurring,
    });
    if (['goal', 'contribution'].includes(e.kind)) this.f.category.disable();
    if (['budget', 'contribution'].includes(e.kind)) this.f.name.disable();
    this.f.custom.disable();
  }
  ngAfterViewInit() {
    this.modal.nativeElement.showModal();
    if (window.matchMedia('(pointer: fine)').matches)
      this.modal.nativeElement.querySelector<HTMLInputElement>('input:not([type="checkbox"])')?.focus();
  }
  changeCategory() {
    this.error.set('');
    if (this.f.category.value === '__new__') this.f.custom.enable();
    else this.f.custom.disable();
  }
  @HostListener('window:beforeunload', ['$event']) warn(event: BeforeUnloadEvent) {
    if (this.form.dirty) event.preventDefault();
  }
  close() {
    if (this.busy()) return;
    if (this.confirm) {
      this.confirm = '';
      return;
    }
    if (this.form.dirty) {
      this.confirm = 'discard';
      return;
    }
    this.done.emit();
  }
  async save() {
    if (this.busy()) return;
    if (this.confirm === 'discard') {
      this.done.emit();
      return;
    }
    const remove = this.confirm === 'delete';
    if (!remove && this.form.invalid) {
      this.form.markAllAsTouched();
      this.modal.nativeElement.querySelector<HTMLElement>('input.ng-invalid,select.ng-invalid')?.focus();
      return;
    }
    const v = this.form.getRawValue();
    const entered = (v.category === '__new__' ? v.custom : v.category).trim();
    const category =
      this.categories.find((c) => c.toLowerCase() === entered.toLowerCase() || t(c) === entered) ??
      entered;
    if (category === '__new__') {
      this.error.set('Choose a different category name.');
      return;
    }
    const name =
      this.entry.kind === 'budget'
        ? category
        : this.entry.kind === 'contribution'
          ? this.goalName
          : v.name.trim() === this.store.displayName(this.entry.name)
            ? this.entry.name
            : v.name.trim();
    const data = {
      ...this.entry,
      category,
      name,
      amount: cents(v.amount),
      day: v.day,
      recurring: v.recurring,
    };
    this.busy.set(true);
    this.error.set('');
    try {
      await this.store.write(remove ? this.entry : data, remove);
      this.done.emit();
    } catch (e) {
      this.error.set(message(e));
    } finally {
      this.busy.set(false);
    }
  }
}
function moneyRaw(amount: number) {
  return (amount / 100).toFixed(2).replace(/\.00$/, '');
}
