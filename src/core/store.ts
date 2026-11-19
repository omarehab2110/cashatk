import { previewNames } from './i18n/arabic';
import { lang, t } from './i18n/language';
import { Appearance } from '../features/appearance/appearance';
import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, distinctUntilChanged, firstValueFrom } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { currentMonth, monthly, Entry } from './finance';
interface State {
  cloudAvailable: boolean;
  user: { id: number; name: string; email: string | null };
  entries: Entry[];
}
export function message(e: unknown) {
  return (
    (e instanceof HttpErrorResponse && e.error?.message) ||
    'Could not reach Cashatk. Check the connection and try again.'
  );
}
@Injectable({ providedIn: 'root' })
export class Store {
  entryLabel(entry: Entry) {
    return entry.name ? this.displayName(entry.name) : t(entry.category);
  }
  displayName(name: string) {
    return lang() === 'ar' && !this.state()?.user.email && Object.hasOwn(previewNames, name)
      ? previewNames[name]
      : name;
  }
  private appearance = inject(Appearance);
  private http = inject(HttpClient);
  private selected = new BehaviorSubject(currentMonth());
  readonly month$ = this.selected.asObservable().pipe(distinctUntilChanged());
  readonly month = toSignal(this.month$, { requireSync: true });
  readonly state = signal<State | null>(null);
  readonly report = computed(() => monthly(this.state()?.entries ?? [], this.month()));
  readonly toast = signal('');
  private timer?: number;
  notify(text: string) {
    window.clearTimeout(this.timer);
    this.toast.set(text);
    this.timer = window.setTimeout(() => this.toast.set(''), 3500);
  }
  select(m: string) {
    if (!/^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(m)) return;
    this.selected.next(m);
    localStorage.setItem('month-' + this.state()?.user.id, m);
  }
  async load() {
    const data = await firstValueFrom(this.http.get<State | null>('/api/session'));
    this.state.set(data);
    if (!data) return false;
    this.select(localStorage.getItem('month-' + data.user.id) ?? currentMonth());
    return true;
  }
  async auth(mode: string, body: object) {
    await firstValueFrom(this.http.post('/api/auth/' + mode, { ...body, month: currentMonth() }));
    if (!(await this.load())) throw new Error('Session unavailable');
  }
  async logout() {
    await firstValueFrom(this.http.post('/api/logout', {}));
    this.state.set(null);
    this.toast.set('');
  }
  async write(e: Entry, remove = false) {
    const url = '/api/entries';
    const result = await firstValueFrom(
      remove
        ? this.http.delete<{ id: number }>(url + '/' + e.id, { body: {} })
        : e.id
          ? this.http.put<{ id: number }>(url + '/' + e.id, e)
          : this.http.post<{ id: number }>(url, e),
    );
    // Update only after the server confirms the change. A reload reads the canonical rows.
    this.state.update((s) => {
      if (!s) return s;
      const entries = s.entries.filter((x) => x.id !== e.id && (!remove || x.goal !== e.id));
      if (!remove) entries.push({ ...e, id: result.id });
      entries.sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id);
      return { ...s, entries };
    });
    if (
      !remove &&
      (!e.id || !['goal', 'contribution'].includes(e.kind) || e.day.slice(0, 7) > this.month())
    )
      this.select(e.day.slice(0, 7));
    if (e.kind === 'contribution' && !remove && !e.id) {
      const completed = this.report().goals.find((g) => g.goal.id === e.goal && g.percent === 100);
      if (completed) {
        this.notify(t('Goal reached') + ' · ' + completed.goal.name);
        void this.appearance.celebrate();
        return;
      }
    }
    this.notify(
      e.kind[0].toUpperCase() + e.kind.slice(1) + (remove ? ' deleted' : e.id ? ' updated' : ' added'),
    );
  }
}
