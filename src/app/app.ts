import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {NavigationEnd, Router, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {VokkoStore} from './core/vokko-store';
import {SplashComponent} from './shared/splash';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [RouterOutlet, SplashComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly routeStage = viewChild<ElementRef<HTMLElement>>('routeStage');

  readonly showSplash = signal(true);
  readonly sessionStatus = this.store.customerApi.sessionStatus;

  constructor() {
    afterNextRender(() => {
      this.store.syncThemeDom();
      this.animateCurrentPage();
    });

    effect(() => {
      this.store.darkMode();
      this.store.syncThemeDom();
    });

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (typeof window !== 'undefined' && !this.showSplash()) {
          requestAnimationFrame(() => this.animateCurrentPage());
        }
      });
  }

  onSplashCompleted(): void {
    this.showSplash.set(false);
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => this.animateCurrentPage());
    }
  }

  private animateCurrentPage(): void {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const host = this.routeStage()?.nativeElement;
    if (!host) return;

    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';

    const pageRoot = host.querySelector<HTMLElement>(':scope > *:not(router-outlet)');
    if (pageRoot && typeof pageRoot.animate === 'function') {
      pageRoot.animate(
        [
          {opacity: 0, transform: 'translateY(10px)'},
          {opacity: 1, transform: 'translateY(0)'},
        ],
        {duration: 300, easing},
      );
    }

    const sections = host.querySelectorAll<HTMLElement>('main > section, main > article');
    if (sections.length > 0 && sections.length <= 12) {
      sections.forEach((section, index) => {
        if (typeof section.animate !== 'function') return;
        section.animate(
          [
            {opacity: 0, transform: 'translateY(12px)'},
            {opacity: 1, transform: 'translateY(0)'},
          ],
          {duration: 340, delay: index * 32, easing, fill: 'both'},
        );
      });
    }
  }
}
