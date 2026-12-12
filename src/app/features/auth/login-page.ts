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
    <main class="min-h-screen bg-[#FAFAF7] px-5 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <div class="flex items-center justify-between mb-6">
          <button
            type="button"
            (click)="goBack()"
            aria-label="Go back"
            class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#111113] hover:bg-[#FEF6D8]"
          >
            <mat-icon>arrow_back</mat-icon>
          </button>
          <span class="blimi-logo-plate w-[38px] h-[38px] inline-flex items-center justify-center rounded-[10px] border border-[#E6E6DF] shadow-xs bg-[#111113] p-1">
            <img
              src="/blimi.png"
              alt="blimi"
              referrerpolicy="no-referrer"
              class="w-full h-full object-contain block"
            />
          </span>
          <div class="w-10"></div>
        </div>

        <h1 class="text-[26px] font-bold text-[#111113]">Welcome back.</h1>
        <p class="text-[14px] text-[#5E5E64] mt-1.5">
          Sign in to manage your service requests, offers, and bookings.
        </p>

        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-7 space-y-4">
          <div>
            <label for="login-email" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              formControlName="email"
              placeholder="name@example.com"
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113] placeholder:text-[#919198]"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="text-[12px] text-[#D64545] mt-1">Enter a valid email address.</p>
            }
          </div>

          <div>
            <label for="login-password" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
              Password
            </label>
            <div class="relative">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                placeholder="Enter your password"
                class="w-full h-[52px] pl-3.5 pr-12 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113] placeholder:text-[#919198]"
              />
              <button
                type="button"
                (click)="showPassword.set(!showPassword())"
                aria-label="Toggle password visibility"
                class="absolute right-1 top-1 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5E5E64] hover:text-[#111113]"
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

          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              (click)="showOtpPanel.set(!showOtpPanel())"
              class="min-h-[44px] text-[13px] font-semibold text-[#5E5E64] hover:text-[#8A5E00]"
            >
              Verify Email / Phone OTP
            </button>
            <button
              type="button"
              [disabled]="sendingForgot()"
              (click)="sendForgotPassword()"
              class="min-h-[44px] text-[13px] font-semibold text-[#8A5E00] hover:underline disabled:opacity-60"
            >
              {{ sendingForgot() ? 'Sending...' : 'Forgot password?' }}
            </button>
          </div>

          @if (forgotMessage()) {
            <div class="p-3.5 rounded-[12px] bg-[#FEF9E2] text-[#16834A] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">check_circle</mat-icon>
              <span>{{ forgotMessage() }}</span>
            </div>
          }

          @if (errorMessage()) {
            <div class="p-3.5 rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">error_outline</mat-icon>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <button
            type="submit"
            [disabled]="submitting()"
            class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">login</mat-icon>
            <span>{{ submitting() ? 'Signing in...' : 'Log in' }}</span>
          </button>
        </form>

        @if (showOtpPanel()) {
          <section class="mt-5 p-4 rounded-[16px] bg-white border border-[#E6E6DF] space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-[14px] font-bold text-[#111113]">Verify account OTP</h2>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  (click)="otpMode.set('email')"
                  class="px-2.5 py-1 rounded-full text-[12px] font-semibold border"
                  [class]="
                    otpMode() === 'email'
                      ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                      : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                  "
                >
                  Email
                </button>
                <button
                  type="button"
                  (click)="otpMode.set('phone')"
                  class="px-2.5 py-1 rounded-full text-[12px] font-semibold border"
                  [class]="
                    otpMode() === 'phone'
                      ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                      : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                  "
                >
                  Phone
                </button>
              </div>
            </div>

            <form [formGroup]="otpForm" (ngSubmit)="submitOtp()" class="space-y-3">
              <div>
                <label for="otp-target" class="block text-[12px] font-semibold text-[#111113] mb-1">
                  {{ otpMode() === 'email' ? 'Email address' : 'Phone number' }}
                </label>
                <input
                  id="otp-target"
                  [type]="otpMode() === 'email' ? 'email' : 'tel'"
                  formControlName="target"
                  [placeholder]="otpMode() === 'email' ? 'name@example.com' : '+234 800 000 0000'"
                  class="w-full h-[46px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                />
              </div>
              <div>
                <label for="otp-token" class="block text-[12px] font-semibold text-[#111113] mb-1">
                  Verification code / token
                </label>
                <input
                  id="otp-token"
                  type="text"
                  formControlName="token"
                  placeholder="Enter OTP token"
                  class="w-full h-[46px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                />
              </div>
              @if (otpStatus()) {
                <p
                  class="text-[12px] font-medium"
                  [class]="otpStatus()!.ok ? 'text-[#16834A]' : 'text-[#D64545]'"
                >
                  {{ otpStatus()!.message }}
                </p>
              }
              <button
                type="submit"
                [disabled]="verifyingOtp()"
                class="w-full h-[44px] rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/60 text-[#8A5E00] text-[13px] font-semibold disabled:opacity-60"
              >
                {{ verifyingOtp() ? 'Verifying...' : 'Verify OTP' }}
              </button>
            </form>
          </section>
        }

      </div>

      <p class="text-center text-[14px] text-[#5E5E64] mt-8">
        New to blimi?
        <a routerLink="/register" class="font-semibold text-[#8A5E00] hover:underline ml-1">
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
  readonly submitting = signal(false);
  readonly sendingForgot = signal(false);
  readonly forgotMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly showOtpPanel = signal(false);
  readonly otpMode = signal<'email' | 'phone'>('email');
  readonly verifyingOtp = signal(false);
  readonly otpStatus = signal<{ok: boolean; message: string} | null>(null);

  readonly form = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)]),
  });

  readonly otpForm = new FormGroup({
    target: new FormControl('', [Validators.required]),
    token: new FormControl('', [Validators.required]),
  });

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.submitting.set(true);
    try {
      const res = await this.store.loginWithCustomerApi({
        email: (raw.email ?? '').trim(),
        password: raw.password ?? '',
      });
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Invalid email or password.');
        return;
      }
      const nextRoute = this.store.addresses().length > 0 ? '/' : '/location-setup';
      await this.router.navigateByUrl(nextRoute);
    } finally {
      this.submitting.set(false);
    }
  }

  async sendForgotPassword(): Promise<void> {
    this.errorMessage.set(null);
    this.forgotMessage.set(null);
    const emailCtrl = this.form.controls.email;
    const email = (emailCtrl.value ?? '').trim();
    if (!email || emailCtrl.invalid) {
      emailCtrl.markAsTouched();
      this.errorMessage.set('Enter your email address above first to reset your password.');
      return;
    }
    this.sendingForgot.set(true);
    try {
      const res = await this.store.forgotPasswordWithCustomerApi(email);
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to send reset instructions.');
        return;
      }
      this.forgotMessage.set(
        res.message ?? 'Password reset instructions have been sent to your email.',
      );
    } finally {
      this.sendingForgot.set(false);
    }
  }

  async submitOtp(): Promise<void> {
    this.otpStatus.set(null);
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }
    const raw = this.otpForm.getRawValue();
    const target = (raw.target ?? '').trim();
    const token = (raw.token ?? '').trim();
    this.verifyingOtp.set(true);
    try {
      const res =
        this.otpMode() === 'email'
          ? await this.store.verifyEmailWithCustomerApi(target, token)
          : await this.store.verifyPhoneWithCustomerApi(target, token);
      if (!res.ok) {
        this.otpStatus.set({ok: false, message: res.error ?? 'Invalid verification code.'});
        return;
      }
      this.otpStatus.set({
        ok: true,
        message:
          this.otpMode() === 'email'
            ? 'Email verified! You can now log in above.'
            : 'Phone verified! You can now log in above.',
      });
    } finally {
      this.verifyingOtp.set(false);
    }
  }

  goBack(): void {
    this.router.navigateByUrl('/onboarding');
  }
}
