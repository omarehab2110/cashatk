import { LanguageSwitch, lang, t } from '../../core/i18n/language';
import { PipArt } from '../pip/pip';
import { Appearance } from '../appearance/appearance';
import { money } from '../../core/finance';
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { Store, message } from '../../core/store';
import { Icon, Brand } from '../../shared/shared';
@Component({
  imports: [LanguageSwitch, ReactiveFormsModule, Icon, Brand, RouterLink, PipArt],
  templateUrl: 'auth.html',
})
export class Auth {
  readonly t = t;
  readonly lang = lang;
  private store = inject(Store);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  register = this.route.snapshot.routeConfig?.path === 'register';
  busy = signal('');
  error = signal('');
  show = false;
  appearance = inject(Appearance);
  demoPercent = 62;
  money = money;
  tryGoal(value: number) {
    if (value === 100 && this.demoPercent < 100) void this.appearance.celebrate();
    this.demoPercent = value;
  }
  move(event: PointerEvent, card: HTMLElement) {
    if (this.appearance.reduced() || event.pointerType !== 'mouse' || event.buttons) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = 'perspective(1000px) rotateY(' + x * 10 + 'deg) rotateX(' + -y * 8 + 'deg)';
  }
  form = inject(FormBuilder).nonNullable.group({
    name: [
      '',
      this.register ? [Validators.required, Validators.pattern(/.*\S.*/), Validators.maxLength(64)] : [],
    ],
    email: [
      '',
      [
        Validators.required,
        (control: AbstractControl) =>
          !this.register && control.value === 'test' ? null : Validators.email(control),
        Validators.maxLength(254),
      ],
    ],
    password: [
      '',
      [Validators.required, Validators.minLength(this.register ? 6 : 1), Validators.maxLength(128)],
    ],
  });
  f = this.form.controls;
  async submit() {
    if (this.busy()) return;
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      document.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }
    const mode = this.register ? 'register' : 'login';
    this.busy.set(mode);
    try {
      await this.store.auth(mode, this.form.getRawValue());
      const redirect = this.route.snapshot.queryParamMap.get('next');
      await this.router.navigateByUrl(
        redirect?.startsWith('/') && !redirect.startsWith('//') ? redirect : '/dashboard',
      );
    } catch (e) {
      this.error.set(message(e));
    } finally {
      this.busy.set('');
    }
  }
}
