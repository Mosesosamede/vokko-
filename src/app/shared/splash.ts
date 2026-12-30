import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  viewChild,
} from '@angular/core';
import {VokkoStore} from '../core/vokko-store';

@Component({
  selector: 'app-splash',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      #splashRoot
      class="relative overflow-hidden min-h-screen bg-[#FAFAF7] flex flex-col items-center justify-between px-6 py-10 pb-safe select-none"
    >
      <!-- Subtle ambient golden-yellow glow -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-[#F5B800]/15 blur-3xl"
      ></div>

      <div class="h-10" aria-hidden="true"></div>

      <!-- Centered Uploaded BLIMI Logo, Jump-Out Tagline & Loader Underneath -->
      <div class="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        <div
          #brandHeader
          class="blimi-logo-plate w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] rounded-[22px] border border-[#E6E6DF] shadow-[0_18px_48px_rgba(17,17,19,0.14)] bg-[#111113] flex items-center justify-center p-1.5"
        >
          <img
            src="/blimi.png"
            alt="blimi"
            referrerpolicy="no-referrer"
            class="w-full h-full object-contain block"
          />
        </div>

        <p
          #taglineEl
          class="motion-safe:opacity-0 text-[16px] sm:text-[18px] font-bold tracking-[-0.01em] text-[#111113] dark:text-[#FACC15] mt-5"
        >
          Your space, our sparkle.
        </p>

        <!-- Loader directly under logo & tagline -->
        <div
          #loaderEl
          class="motion-safe:opacity-0 mt-7 w-full max-w-[200px] flex flex-col items-center gap-3"
        >
          <span
            aria-hidden="true"
            class="w-6 h-6 rounded-full border-[2.5px] border-[#E6E6DF] dark:border-[#2C2C34] border-t-[#F5B800] dark:border-t-[#FACC15] animate-spin"
          ></span>

          <div
            role="progressbar"
            aria-label="Loading blimi"
            aria-valuemin="0"
            aria-valuemax="100"
            class="w-full h-1.5 bg-[#E6E6DF] rounded-full overflow-hidden"
          >
            <div
              #progressFill
              style="transform: scaleX(0.06)"
              class="h-full w-full bg-[#F5B800] dark:bg-[#FACC15] rounded-full origin-left"
            ></div>
          </div>
        </div>
      </div>

      <!-- Optional Skip / Continue -->
      <div class="relative z-10 flex flex-col items-center">
        <button
          type="button"
          (click)="finish()"
          class="min-h-[44px] px-4 text-[13px] font-semibold text-[#5E5E64] hover:text-[#111113] transition-colors"
        >
          Continue
        </button>
      </div>
    </main>
  `,
})
export class SplashComponent implements OnDestroy {
  readonly store = inject(VokkoStore);
  readonly durationMs = input<number>(4200);
  readonly completed = output<void>();

  readonly splashRoot = viewChild<ElementRef<HTMLElement>>('splashRoot');
  readonly brandHeader = viewChild<ElementRef<HTMLElement>>('brandHeader');
  readonly taglineEl = viewChild<ElementRef<HTMLElement>>('taglineEl');
  readonly loaderEl = viewChild<ElementRef<HTMLElement>>('loaderEl');
  readonly progressFill = viewChild<ElementRef<HTMLElement>>('progressFill');

  private timer: ReturnType<typeof setTimeout> | null = null;
  private finished = false;

  constructor() {
    afterNextRender(() => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const headerEl = this.brandHeader()?.nativeElement;
      const tagline = this.taglineEl()?.nativeElement;
      const loader = this.loaderEl()?.nativeElement;
      const fillEl = this.progressFill()?.nativeElement;
      const durationSec = Math.max(1.2, this.durationMs() / 1000);

      if (!reducedMotion) {
        const springEase = 'cubic-bezier(0.22, 1, 0.36, 1)';
        if (headerEl && typeof headerEl.animate === 'function') {
          headerEl.animate(
            [
              {opacity: 0, transform: 'translateY(12px) scale(0.94)'},
              {opacity: 1, transform: 'translateY(0) scale(1)'},
            ],
            {duration: 450, easing: springEase, fill: 'both'},
          );
        }
        if (tagline) {
          if (typeof tagline.animate === 'function') {
            tagline.animate(
              [
                {opacity: 0, transform: 'translateY(16px) scale(0.76)'},
                {opacity: 1, transform: 'translateY(-5px) scale(1.09)'},
                {opacity: 1, transform: 'translateY(0) scale(1)'},
              ],
              {delay: 350, duration: 520, easing: springEase, fill: 'both'},
            );
          } else {
            tagline.style.opacity = '1';
          }
        }
        if (loader) {
          if (typeof loader.animate === 'function') {
            loader.animate(
              [
                {opacity: 0, transform: 'translateY(8px)'},
                {opacity: 1, transform: 'translateY(0)'},
              ],
              {delay: 550, duration: 380, easing: 'ease-out', fill: 'both'},
            );
          } else {
            loader.style.opacity = '1';
          }
        }
        if (fillEl) {
          if (typeof fillEl.animate === 'function') {
            fillEl.animate(
              [
                {transform: 'scaleX(0.06)'},
                {transform: 'scaleX(1)'},
              ],
              {
                delay: 250,
                duration: Math.max(800, (durationSec - 0.35) * 1000),
                easing: 'ease-in-out',
                fill: 'both',
              },
            );
          } else {
            fillEl.style.transform = 'scaleX(1)';
          }
        }
      } else if (fillEl) {
        fillEl.style.transform = 'scaleX(1)';
      }

      this.timer = setTimeout(() => {
        this.finish();
      }, this.durationMs());
    });
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  finish(): void {
    if (this.finished) return;
    this.finished = true;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    const reducedMotion =
      typeof window === 'undefined' ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const rootEl = this.splashRoot()?.nativeElement;
    if (!reducedMotion && rootEl && typeof rootEl.animate === 'function') {
      rootEl
        .animate([{opacity: 1}, {opacity: 0}], {duration: 280, easing: 'ease-out', fill: 'forwards'})
        .finished.then(
          () => this.completed.emit(),
          () => this.completed.emit(),
        );
    } else {
      this.completed.emit();
    }
  }
}
