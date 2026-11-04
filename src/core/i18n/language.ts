import { ViewChange } from '../transition';
import { Component, signal, inject } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import ar from '@angular/common/locales/ar';
import { arabic } from './arabic';

registerLocaleData(ar);
export const lang = signal(localStorage.getItem('cashatk-language') === 'ar' ? 'ar' : 'en');
export function t(text: string) {
  if (lang() !== 'ar') return text;
  if (Object.hasOwn(arabic, text)) return arabic[text];
  if (text.endsWith('% left')) return 'المتبقي ' + text.slice(0, -5);
  if (text.startsWith('EGP ') && text.endsWith(' short')) return 'عجز ' + text.slice(4, -6) + ' ج.م';
  return text;
}
function applyLanguage() {
  document.documentElement.lang = lang();
  document.documentElement.dir = lang() === 'ar' ? 'rtl' : 'ltr';
}
applyLanguage();
@Component({
  selector: 'language-switch',
  template: `<button
    class="language"
    type="button"
    [attr.lang]="lang() === 'ar' ? 'en' : 'ar'"
    (click)="toggle()"
  >
    {{ lang() === 'ar' ? 'English' : 'العربية' }}
  </button>`,
})
export class LanguageSwitch {
  lang = lang;
  private transition = inject(ViewChange);
  toggle() {
    this.transition.reveal(() => {
      const title = document.title.split(' · ')[0];
      const english = Object.keys(arabic).find((key) => arabic[key] === title) ?? title;
      lang.update((l) => (l === 'ar' ? 'en' : 'ar'));
      localStorage.setItem('cashatk-language', lang());
      applyLanguage();
      document.title = t(english) + ' · Cashatk';
    });
  }
}
