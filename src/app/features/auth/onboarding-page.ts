import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {IMG_HERO} from '../../core/media-assets';

@Component({
  selector: 'app-onboarding-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <main class="min-h-screen bg-[#F8FAF9] flex flex-col justify-between max-w-2xl mx-auto px-5 py-6">
      <div class="flex items-center justify-between">
        <span class="text-[20px] font-extrabold tracking-tight text-[#087F5B]">Vokko</span>
        <button
          type="button"
          (click)="finishOnboarding()"
          class="min-h-[44px] px-3 text-[14px] font-semibold text-[#75827C] hover:text-[#17211D] transition-colors"
        >
          Skip
        </button>
      </div>

      <section class="my-6 flex-1 flex flex-col justify-center">
        @if (slide() === 0) {
          <div class="space-y-6">
            <div class="rounded-[24px] overflow-hidden border border-[#E8EEEB] aspect-[4/3] bg-[#E6F4EF]">
              <img
                [src]="heroImg"
                alt="Home care specialist tidying a bright living room"
                referrerpolicy="no-referrer"
                class="w-full h-full object-cover"
              />
            </div>
            <div class="space-y-2.5">
              <h1 class="text-[30px] font-bold text-[#17211D] leading-[1.2] text-balance">
                Everything you need, in one place.
              </h1>
              <p class="text-[16px] text-[#75827C] leading-relaxed">
                Find professionals for cleaning, laundry and property care.
              </p>
            </div>
          </div>
        } @else if (slide() === 1) {
          <div class="space-y-6">
            <div class="rounded-[24px] bg-white border border-[#E8EEEB] p-5 space-y-3 shadow-[0_2px_8px_rgba(23,33,29,0.04)]">
              <div class="p-3.5 rounded-[14px] bg-[#E6F4EF] border border-[#B7E4D4] flex items-center justify-between">
                <div>
                  <p class="text-[12px] font-semibold text-[#066447]">Your proposed budget</p>
                  <p class="text-[22px] font-extrabold text-[#17211D] tabular-nums mt-0.5">₦18,000</p>
                </div>
                <mat-icon class="!text-[28px] !w-7 !h-7 text-[#087F5B]">payments</mat-icon>
              </div>
              <div class="p-3.5 rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] flex items-center justify-between">
                <div>
                  <p class="text-[14px] font-semibold text-[#17211D]">Verified Cleaning Team</p>
                  <p class="text-[12px] text-[#75827C]">4.9 ★ · Verified · Matches budget</p>
                </div>
                <span class="text-[16px] font-bold text-[#087F5B] tabular-nums">₦18,000</span>
              </div>
              <div class="p-3.5 rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] flex items-center justify-between">
                <div>
                  <p class="text-[14px] font-semibold text-[#17211D]">Home Care Specialist</p>
                  <p class="text-[12px] text-[#75827C]">4.9 ★ · Verified · 2-person team</p>
                </div>
                <span class="text-[16px] font-bold text-[#17211D] tabular-nums">₦20,500</span>
              </div>
            </div>
            <div class="space-y-2.5">
              <h1 class="text-[30px] font-bold text-[#17211D] leading-[1.2] text-balance">
                Your budget. Your choice.
              </h1>
              <p class="text-[16px] text-[#75827C] leading-relaxed">
                Suggest what you want to spend and compare offers from professionals.
              </p>
            </div>
          </div>
        } @else {
          <div class="space-y-6">
            <div class="rounded-[24px] bg-white border border-[#E8EEEB] p-5 space-y-4 shadow-[0_2px_8px_rgba(23,33,29,0.04)]">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-[12px] bg-[#E9F7EF] text-[#16834A] flex items-center justify-center">
                  <mat-icon>check_circle</mat-icon>
                </div>
                <div>
                  <p class="text-[16px] font-bold text-[#17211D]">Your provider is confirmed.</p>
                  <p class="text-[13px] text-[#75827C]">Confirmed Service Booking · Sun, 10:00 AM</p>
                </div>
              </div>
              <div class="space-y-2.5 pt-2 border-t border-[#E8EEEB] text-[14px]">
                <div class="flex items-center gap-2.5 text-[#17211D]">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B]">check_circle</mat-icon>
                  <span>Booking confirmed</span>
                </div>
                <div class="flex items-center gap-2.5 text-[#17211D]">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B]">check_circle</mat-icon>
                  <span>Provider on the way</span>
                </div>
                <div class="flex items-center gap-2.5 text-[#75827C]">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#A0AAA5]">radio_button_unchecked</mat-icon>
                  <span>Service completed</span>
                </div>
              </div>
            </div>
            <div class="space-y-2.5">
              <h1 class="text-[30px] font-bold text-[#17211D] leading-[1.2] text-balance">
                Reliable services, made simple.
              </h1>
              <p class="text-[16px] text-[#75827C] leading-relaxed">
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
              [class]="slide() === idx ? 'w-7 bg-[#087F5B]' : 'w-2 bg-[#DCE8E2]'"
            ></button>
          }
        </div>

        @if (slide() < 2) {
          <button
            type="button"
            (click)="nextSlide()"
            class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
          >
            Next
          </button>
        } @else {
          <button
            type="button"
            (click)="finishOnboarding()"
            class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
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
