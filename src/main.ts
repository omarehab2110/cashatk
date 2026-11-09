import { lang, t } from './core/i18n/language';
import { bootstrapApplication } from '@angular/platform-browser';
import { Component, inject } from '@angular/core';
import {
  provideRouter,
  Routes,
  RouterOutlet,
  Router,
  CanActivateFn,
  withComponentInputBinding,
} from '@angular/router';
import { provideHttpClient, HttpErrorResponse } from '@angular/common/http';
import { Store } from './core/store';
import { Appearance } from './features/appearance/appearance';
import { Icon } from './shared/shared';
import { Auth } from './features/auth/auth';
import { Workspace, pages } from './features/workspace/workspace';

const guard: CanActivateFn = async (_, state) => {
  const store = inject(Store),
    router = inject(Router);
  if (!store.state()) {
    try {
      if (!(await store.load()))
        return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 401)
        return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
      return router.parseUrl('/offline');
    }
  }
  return true;
};
@Component({
  template: `<main class="empty">
    <h1>{{ t('Unable to load your account') }}</h1>
    <p>{{ t('Check your connection and try again.') }}</p>
    <a href="/dashboard">{{ t('Try again') }}</a>
  </main>`,
})
class Offline {
  t = t;
}
const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'offline', component: Offline },
  ...['login', 'register'].map((path) => ({
    path,
    component: Auth,
    title: () => t(path === 'login' ? 'Sign in' : 'Register') + ' · Cashatk',
    canActivate: [() => !inject(Store).state() || inject(Router).parseUrl('/dashboard')],
  })),
  ...pages.flatMap((page) =>
    [page.path, page.path + '/edit/:id'].map((path) => ({
      path,
      component: Workspace,
      canActivate: [guard],
      title: () => t(page.name) + ' · Cashatk',
      data: { page },
    })),
  ),
  { path: '**', redirectTo: 'dashboard' },
];
@Component({
  selector: 'cash-app',
  imports: [RouterOutlet, Icon],
  host: { '[attr.data-scene]': 'appearance.scene().id', '[class.still]': 'appearance.reduced()' },
  template: `<router-outlet (activate)="ready()" />
    <div class="toast" role="status" [class.show]="store.toast()">
      <ico name="circle-check" />{{ t(store.toast()) }}
    </div>`,
})
class App {
  readonly t = t;
  readonly lang = lang;
  ready() {
    const boot = document.querySelector('.boot');
    if (!boot) return;
    if (this.appearance.reduced()) {
      boot.remove();
      return;
    }
    const exit = boot.animate(
      [{ clipPath: 'circle(72vmax at 50% 50%)' }, { clipPath: 'circle(0 at 50% 50%)' }],
      { duration: 380, easing: 'cubic-bezier(.68,0,.24,1)', fill: 'forwards' },
    );
    exit.finished.finally(() => boot.remove());
  }
  appearance = inject(Appearance);
  store = inject(Store);
}
bootstrapApplication(App, {
  providers: [provideHttpClient(), provideRouter(routes, withComponentInputBinding())],
}).catch(console.error);
