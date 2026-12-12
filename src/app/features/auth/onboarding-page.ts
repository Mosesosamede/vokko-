import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {IMG_HERO} from '../../core/media-assets';

@Component({
  selector: 'app-onboarding-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <main class="min-h-screen bg-[#FAFAF7] flex flex-col justify-between max-w-2xl mx-auto px-5 py-6">
      <div class="flex items-center justify-between">
        <span class="blimi-logo-plate w-[38px] h-[38px] inline-flex items-center justify-center rounded-[10px] border border-[#E6E6DF] shadow-xs bg-[#111113] p-1">
          <img
            src="/blimi.png"
            alt="blimi"
            referrerpolicy="no-referrer"
            class="w-full h-full object-contain block"
          />
        </span>
        <button
          type="button"
          (click)="finishOnboarding()"
          class="min-h-[44px] px-3 text-[14px] font-semibold text-[#5E5E64] hover:text-[#111113] transition-colors"
        >
          Skip
        </button>
      </div>

      <section class="my-6 flex-1 flex flex-col justify-center">
        @if (slide() === 0) {
          <div class="space-y-6">
            <div class="rounded-[24px] overflow-hidden border border-[#E6E6DF] aspect-[4/3] bg-[#FEF6D8]">
              <img
                [src]="heroImg"
                alt="Home care specialist tidying a bright living room"
                referrerpolicy="no-referrer"
                class="w-full h-full object-cover"
              />
            </div>
            <div class="space-y-2.5">
              <h1 class="text-[30px] font-bold text-[#111113] leading-[1.2] text-balance">
                Everything you need, in one place.
              </h1>
              <p class="text-[16px] text-[#5E5E64] leading-relaxed">
                Find professionals for cleaning, laundry and property care.
              </p>
            </div>
          </div>
        } @else if (slide() === 1) {
          <div class="space-y-6">
            <div class="rounded-[24px] bg-white border border-[#E6E6DF] p-5 space-y-3 shadow-[0_2px_8px_rgba(17,17,19,0.04)]">
              <div class="p-3.5 rounded-[14px] bg-[#FEF6D8] border border-[#FDE68A] flex items-center justify-between">
                <div>
                  <p class="text-[12px] font-semibold text-[#6E4900]">Your proposed budget</p>
                  <p class="text-[22px] font-extrabold text-[#111113] tabular-nums mt-0.5">₦18,000</p>
                </div>
                <mat-icon class="!text-[28px] !w-7 !h-7 text-[#8A5E00]">payments</mat-icon>
              </div>
              <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-between">
                <div>
                  <p class="text-[14px] font-semibold text-[#111113]">Verified Cleaning Team</p>
                  <p class="text-[12px] text-[#5E5E64]">4.9 ★ · Verified · Matches budget</p>
                </div>
                <span class="text-[16px] font-bold text-[#8A5E00] tabular-nums">₦18,000</span>
              </div>
              <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-between">
                <div>
                  <p class="text-[14px] font-semibold text-[#111113]">Home Care Specialist</p>
                  <p class="text-[12px] text-[#5E5E64]">4.9 ★ · Verified · 2-person team</p>
                </div>
                <span class="text-[16px] font-bold text-[#111113] tabular-nums">₦20,500</span>
              </div>
            </div>
            <div class="space-y-2.5">
              <h1 class="text-[30px] font-bold text-[#111113] leading-[1.2] text-balance">
                Your budget. Your choice.
              </h1>
              <p class="text-[16px] text-[#5E5E64] leading-relaxed">
                Suggest what you want to spend and compare offers from professionals.
              </p>
            </div>
          </div>
        } @else {
          <div class="space-y-6">
            <div class="rounded-[24px] bg-white border border-[#E6E6DF] p-5 space-y-4 shadow-[0_2px_8px_rgba(17,17,19,0.04)]">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-[12px] bg-[#FEF9E2] text-[#8A5E00] flex items-center justify-center">
                  <mat-icon>check_circle</mat-icon>
                </div>
                <div>
                  <p class="text-[16px] font-bold text-[#111113]">Your provider is confirmed.</p>
                  <p class="text-[13px] text-[#5E5E64]">Confirmed Service Booking · Sun, 10:00 AM</p>
                </div>
              </div>
              <div class="space-y-2.5 pt-2 border-t border-[#E6E6DF] text-[14px]">
                <div class="flex items-center gap-2.5 text-[#111113]">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">check_circle</mat-icon>
                  <span>Booking confirmed</span>
                </div>
                <div class="flex items-center gap-2.5 text-[#111113]">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">check_circle</mat-icon>
                  <span>Provider on the way</span>
                </div>
                <div class="flex items-center gap-2.5 text-[#5E5E64]">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#919198]">radio_button_unchecked</mat-icon>
                  <span>Service completed</span>
                </div>
              </div>
            </div>
            <div class="space-y-2.5">
              <h1 class="text-[30px] font-bold text-[#111113] leading-[1.2] text-balance">
                Reliable services, made simple.
              </h1>
              <p class="text-[16px] text-[#5E5E64] leading-relaxed">
                Choose your provider, track your booking and get the job done.
              </p>
            </div>
          </div>
        }
      </section>

      <div class="space-y-5 pt-4">
        <div class="flex items-center justify-center gap-2" aria-label="Onboarding progress">
          @for (idx of [0, 1, 2]; track idx) {
            <button
              type="button"
              (click)="slide.set(idx)"
              [attr.aria-label]="'Go to slide ' + (idx + 1)"
              class="h-2 rounded-full transition-all"
              [class]="slide() === idx ? 'w-7 bg-[#F5B800]' : 'w-2 bg-[#E4DFC8]'"
            ></button>
          }
        </div>

        @if (slide() < 2) {
          <button
            type="button"
            (click)="nextSlide()"
            class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-bold transition-colors"
          >
            Next
          </button>
        } @else {
          <button
            type="button"
            (click)="finishOnboarding()"
            class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-bold transition-colors"
          >
            Get Started
          </button>
        }
      </div>
    </main>
  `,
})
export class OnboardingPage {
  private readonly router = inject(Router);
  readonly heroImg = IMG_HERO;
  readonly slide = signal(0);

  nextSlide(): void {
    this.slide.update((v) => Math.min(2, v + 1));
  }

  finishOnboarding(): void {
    this.router.navigateByUrl('/login');
  }
}
