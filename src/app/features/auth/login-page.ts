import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#F8FAF9] px-5 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <div class="flex items-center justify-between mb-6">
          <button
            type="button"
            (click)="goBack()"
            aria-label="Go back"
            class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#17211D] hover:bg-[#E6F4EF]"
          >
            <mat-icon>arrow_back</mat-icon>
          </button>
          <span class="text-[20px] font-extrabold tracking-tight text-[#087F5B]">Vokko</span>
          <div class="w-10"></div>
        </div>

        <h1 class="text-[26px] font-bold text-[#17211D]">Welcome back.</h1>
        <p class="text-[14px] text-[#75827C] mt-1.5">
          Sign in to manage your service requests, offers, and bookings.
        </p>

        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-7 space-y-4">
          <div>
            <label for="login-identifier" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
              Email or phone number
            </label>
            <input
              id="login-identifier"
              type="text"
              formControlName="identifier"
              placeholder="tolu.adeyemi@example.com"
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px] text-[#17211D] placeholder:text-[#A0AAA5]"
            />
            @if (form.controls.identifier.touched && form.controls.identifier.invalid) {
              <p class="text-[12px] text-[#D64545] mt-1">Enter your email address or phone number.</p>
            }
          </div>

          <div>
            <label for="login-password" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
              Password
            </label>
            <div class="relative">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                placeholder="Enter your password"
                class="w-full h-[52px] pl-3.5 pr-12 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px] text-[#17211D] placeholder:text-[#A0AAA5]"
              />
              <button
                type="button"
                (click)="showPassword.set(!showPassword())"
                aria-label="Toggle password visibility"
                class="absolute right-1 top-1 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#75827C] hover:text-[#17211D]"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">
                  {{ showPassword() ? 'visibility_off' : 'visibility' }}
                </mat-icon>
              </button>
            </div>
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="text-[12px] text-[#D64545] mt-1">Password must be at least 6 characters.</p>
            }
          </div>

          <div class="flex justify-end">
            <button
              type="button"
              (click)="forgotSent.set(true)"
              class="min-h-[44px] text-[13px] font-semibold text-[#087F5B] hover:underline"
            >
              Forgot password?
            </button>
          </div>

          @if (forgotSent()) {
            <div class="p-3.5 rounded-[12px] bg-[#E9F7EF] text-[#16834A] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">check_circle</mat-icon>
              <span>Password reset instructions have been sent to your email.</span>
            </div>
          }

          <button
            type="submit"
            class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
          >
            Log in
          </button>
        </form>

        <div class="my-6 flex items-center gap-3">
          <div class="h-px flex-1 bg-[#E8EEEB]"></div>
          <span class="text-[12px] text-[#75827C]">or</span>
          <div class="h-px flex-1 bg-[#E8EEEB]"></div>
        </div>

        <button
          type="button"
          (click)="continueAsDemo()"
          class="w-full h-[52px] rounded-[14px] bg-white border border-[#DCE8E2] hover:bg-[#F8FAF9] text-[#17211D] text-[15px] font-semibold transition-colors flex items-center justify-center gap-2"
        >
          <mat-icon class="!text-[20px] !w-5 !h-5 text-[#087F5B]">verified_user</mat-icon>
          <span>Continue as Tolu Adeyemi</span>
        </button>
      </div>

      <p class="text-center text-[14px] text-[#75827C] mt-8">
        New to Vokko?
        <a routerLink="/register" class="font-semibold text-[#087F5B] hover:underline ml-1">
          Create an account
        </a>
      </p>
    </main>
  `,
})
export class LoginPage {
  private readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly showPassword = signal(false);
  readonly forgotSent = signal(false);

  readonly form = new FormGroup({
    identifier: new FormControl('tolu.adeyemi@example.com', [Validators.required]),
    password: new FormControl('vokko2026', [Validators.required, Validators.minLength(6)]),
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.login(this.form.value.identifier ?? 'tolu.adeyemi@example.com');
    this.router.navigateByUrl('/location-setup');
  }

  continueAsDemo(): void {
    this.store.login('tolu.adeyemi@example.com');
    this.router.navigateByUrl('/');
  }

  goBack(): void {
    this.router.navigateByUrl('/onboarding');
  }
}
