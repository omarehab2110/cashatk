import { lang, t } from '../../core/i18n/language';
import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Store, message } from '../../core/store';
import { Icon } from '../../shared/shared';
import { PipArt } from '../pip/pip';
import { cashStatus } from '../../core/finance';

interface Reply {
  answer: string;
  source: string;
  fallback?: boolean;
}
@Component({
  selector: 'cash-assistant',
  imports: [DatePipe, FormsModule, Icon, PipArt],
  templateUrl: 'assistant.html',
  styleUrl: 'assistant.css',
})
export class Assistant {
  readonly t = t;
  readonly lang = lang;
  @ViewChild('thread') thread!: ElementRef<HTMLElement>;
  private http = inject(HttpClient);
  store = inject(Store);
  suggestions = [
    'Month summary',
    'Where did my money go?',
    'Check budgets',
    'Compare last month',
    'My goals',
    'How can I spend less?',
  ];
  question = '';
  cloud = false;
  pending = signal(false);
  messages = signal<{ question: string; reply?: Reply }[]>([]);
  get mood() {
    const { income, spent } = this.store.report();
    return cashStatus(income, spent).mood;
  }
  private scroll() {
    requestAnimationFrame(() => {
      const el = this.thread.nativeElement;
      el.scrollTop = el.scrollHeight;
    });
  }
  async ask(text: string) {
    const question = text.trim();
    if (!question || this.pending()) return;
    this.pending.set(true);
    this.question = '';
    const history = this.messages().slice(-19);
    this.messages.set([...history, { question }]);
    this.scroll();
    let reply: Reply;
    try {
      reply = await firstValueFrom(
        this.http.post<Reply>('/api/assistant', {
          month: this.store.month(),
          question,
          cloud: this.cloud,
          language: lang(),
        }),
      );
    } catch (error) {
      reply = { answer: t(message(error)), source: 'Request failed' };
    }
    this.messages.set([...history, { question, reply }]);
    this.pending.set(false);
    this.scroll();
  }
}
