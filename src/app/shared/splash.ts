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
import {animate} from 'motion';
import {VokkoStore} from '../core/vokko-store';

@Component({
  selector: 'app-splash',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      #splashRoot
      class="relative overflow-hidden min-h-screen bg-[#F8FAF9] flex flex-col items-center justify-between px-6 py-12 pb-safe select-none"
    >
      <!-- Subtle ambient mint glow -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-[#E6F4EF]/80 blur-3xl"
      ></div>

      <div class="h-6" aria-hidden="true"></div>

      <!-- Centered Vokko Logo & Tagline -->
      <div #brandLockup class="relative z-10 flex flex-col items-center text-center">
        <div
          class="w-[74px] h-[74px] rounded-[20px] bg-[#087F5B] flex items-center justify-center shadow-[0_10px_28px_rgba(8,127,91,0.22)] mb-5"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            fill="none"
            class="w-10 h-10"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M8.5 10.5L18 26.5L27.5 10.5"
              stroke="#FFFFFF"
              stroke-width="3.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              d="M14.2 10.5L18 17L21.8 10.5"
              stroke="#B7E4D4"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </div>

        <h1 class="text-[32px] font-extrabold tracking-[-0.02em] text-[#17211D] leading-none">
          Vokko
        </h1>
        <svg
          viewBox="0 0 88 10"
          fill="none"
          aria-hidden="true"
          class="w-[88px] h-[10px] mt-1"
        >
          <path
            d="M 4 5.5 L 68 5.5 C 76 5.5, 81 4.2, 84 2"
            [attr.stroke]="store.darkMode() ? '#34D399' : '#087F5B'"
            stroke-width="2"
            stroke-linecap="round"
          />
          <circle cx="84" cy="2" r="2" [attr.fill]="store.darkMode() ? '#34D399' : '#087F5B'" />
        </svg>

        <p class="text-[15px] font-medium text-[#75827C] mt-2">
          Services made simpler.
        </p>
      </div>

      <!-- Loading Indicator -->
      <div class="relative z-10 w-full max-w-[180px] flex flex-col items-center gap-3">
        <div class="flex items-center gap-1.5" aria-hidden="true">
          <span class="w-1.5 h-1.5 rounded-full bg-[#087F5B] animate-pulse"></span>
          <span class="w-1.5 h-1.5 rounded-full bg-[#B7E4D4] animate-pulse"></span>
          <span class="w-1.5 h-1.5 rounded-full bg-[#087F5B] animate-pulse"></span>
        </div>

        <div
          role="progressbar"
          aria-label="Loading Vokko"
          aria-valuemin="0"
          aria-valuemax="100"
          class="w-full h-1.5 bg-[#E8EEEB] rounded-full overflow-hidden"
        >
          <div
            #progressFill
            class="h-full w-full bg-[#087F5B] rounded-full origin-left"
          ></div>
        </div>

        <button
          type="button"
          (click)="finish()"
          class="min-h-[44px] px-4 text-[13px] font-semibold text-[#75827C] hover:text-[#087F5B] transition-colors"
        >
          Continue
        </button>
      </div>
    </main>
  `,
})
export class SplashComponent implements OnDestroy {
  readonly store = inject(VokkoStore);
  readonly durationMs = input<number>(1800);
  readonly completed = output<void>();

  readonly splashRoot = viewChild<ElementRef<HTMLElement>>('splashRoot');
  readonly brandLockup = viewChild<ElementRef<HTMLElement>>('brandLockup');
  readonly progressFill = viewChild<ElementRef<HTMLElement>>('progressFill');

  private timer: ReturnType<typeof setTimeout> | null = null;
  private finished = false;

  constructor() {
    afterNextRender(() => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const lockupEl = this.brandLockup()?.nativeElement;
      const fillEl = this.progressFill()?.nativeElement;
      const durationSec = Math.max(0.6, this.durationMs() / 1000);

      if (!reducedMotion) {
        if (lockupEl) {
          animate(
            lockupEl,
            {opacity: [0, 1], y: [10, 0], scale: [0.96, 1]},
            {duration: 0.48, ease: 'easeOut'},
          );
        }
        if (fillEl) {
          animate(
            fillEl,
            {scaleX: [0.08, 1]},
            {duration: durationSec, ease: 'easeInOut'},
          );
        }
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
    if (!reducedMotion && rootEl) {
      animate(rootEl, {opacity: [1, 0]}, {duration: 0.22, ease: 'easeOut'}).then(() => {
        this.completed.emit();
      });
    } else {
      this.completed.emit();
    }
  }
}
