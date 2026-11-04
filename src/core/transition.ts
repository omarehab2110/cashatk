import { NgZone, Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ViewChange {
  private zone = inject(NgZone);

  reveal(change: () => void) {
    if (
      !document.startViewTransition ||
      document.querySelector('cash-app.still') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      change();
      return;
    }
    const transition = document.startViewTransition(() => this.zone.run(change));
    transition.ready.catch(() => {
      /* The browser can skip a transition when the tab is hidden. */
    });
  }
}
