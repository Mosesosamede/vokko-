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
import {Router} from '@angular/router';
import {animate} from 'motion';

@Component({
  selector: 'app-splash-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="min-h-screen bg-[#F8FAF9] flex flex-col items-center justify-between px-6 py-12 pb-safe select-none"
    >
      <div class="h-6" aria-hidden="true"></div>

      <!-- Centered Vokko Logo & Tagline -->
      <div #brandLockup class="flex flex-col items-center text-center">
        <div
          class="w-[68px] h-[68px] rounded-[18px] bg-[#087F5B] flex items-center justify-center shadow-[0_8px_24px_rgba(8,127,91,0.18)] mb-5"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            fill="none"
            class="w-9 h-9"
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

        <h1 class="text-[30px] font-extrabold tracking-[-0.02em] text-[#17211D] leading-tight">
          Vokko
        </h1>
        <p class="text-[15px] font-medium text-[#75827C] mt-1.5">
          Services made simpler.
        </p>
      </div>

      <!-- Minimal Bottom Loading Indicator -->
      <div class="w-full max-w-[168px] flex flex-col items-center gap-3">
        <div
          role="progressbar"
          aria-label="Loading Vokko"
          aria-valuemin="0"
          aria-valuemax="100"
          class="w-full h-1 bg-[#E8EEEB] rounded-full overflow-hidden"
        >
          <div
            #progressFill
            class="h-full w-full bg-[#087F5B] rounded-full origin-left"
          ></div>
        </div>

        <button
          type="button"
          (click)="advance()"
          class="min-h-[44px] px-4 text-[13px] font-semibold text-[#75827C] hover:text-[#087F5B] transition-colors"
        >
          Continue
        </button>
      </div>
    </main>
  `,
})
export class SplashPage implements OnDestroy {
  private readonly router = inject(Router);

  readonly autoNavigate = input<boolean>(true);
  readonly nextRoute = input<string>('/onboarding');
  readonly completed = output<void>();

  readonly brandLockup = viewChild<ElementRef<HTMLElement>>('brandLockup');
  readonly progressFill = viewChild<ElementRef<HTMLElement>>('progressFill');

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    afterNextRender(() => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const lockupEl = this.brandLockup()?.nativeElement;
      const fillEl = this.progressFill()?.nativeElement;

      if (!reducedMotion) {
        if (lockupEl) {
          animate(
            lockupEl,
            {opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)']},
            {duration: 0.45, ease: 'easeOut'},
          );
        }
        if (fillEl) {
          animate(
            fillEl,
            {transform: ['scaleX(0.12)', 'scaleX(1)']},
            {duration: 2.0, ease: 'easeInOut'},
          );
        }
      }

      if (this.autoNavigate()) {
        this.timer = setTimeout(() => {
          this.advance();
        }, 2100);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
  }

  advance(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.completed.emit();
    if (this.autoNavigate()) {
      this.router.navigateByUrl(this.nextRoute());
    }
  }
}
