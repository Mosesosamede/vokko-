import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#FAFAF7] px-5 py-6 max-w-md mx-auto">
      <div class="flex items-center justify-between mb-5">
        <a
          routerLink="/login"
          aria-label="Back to login"
          class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#111113] hover:bg-[#FEF6D8]"
        >
          <mat-icon>arrow_back</mat-icon>
        </a>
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

      @if (!pendingVerificationEmail()) {
        <div>
          <h1 class="text-[26px] font-bold text-[#111113]">Create your account.</h1>
          <p class="text-[14px] text-[#5E5E64] mt-1">
            Book trusted home, laundry, and office care professionals.
          </p>

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-4">
            <div>
              <label for="reg-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                formControlName="fullName"
                placeholder="e.g. Ada Obi"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
              @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1">Please enter your full name.</p>
              }
            </div>

            <div>
              <label for="reg-email" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                formControlName="email"
                placeholder="name@example.com"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1">Enter a valid email address.</p>
              }
            </div>

            <div>
              <label for="reg-phone" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Phone number
              </label>
              <input
                id="reg-phone"
                type="tel"
                formControlName="phone"
                placeholder="+234 800 000 0000"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
              @if (form.controls.phone.touched && form.controls.phone.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1">Enter your phone number.</p>
              }
            </div>

            <div>
              <label for="reg-pass" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Password
              </label>
              <div class="relative">
                <input
                  id="reg-pass"
                  [type]="showPass() ? 'text' : 'password'"
                  formControlName="password"
                  placeholder="Minimum 8 characters"
                  class="w-full h-[52px] pl-3.5 pr-12 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
                />
                <button
                  type="button"
                  (click)="showPass.set(!showPass())"
                  aria-label="Toggle password visibility"
                  class="absolute right-1 top-1 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5E5E64]"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">
                    {{ showPass() ? 'visibility_off' : 'visibility' }}
                  </mat-icon>
                </button>
              </div>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1">Password must be at least 8 characters.</p>
              }
            </div>

            <div>
              <label for="reg-confirm" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Confirm password
              </label>
              <input
                id="reg-confirm"
                [type]="showPass() ? 'text' : 'password'"
                formControlName="confirmPassword"
                placeholder="Re-enter password"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
              @if (mismatchError()) {
                <p class="text-[12px] text-[#D64545] mt-1">Passwords do not match.</p>
              }
            </div>

            <label class="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                formControlName="agreeTerms"
                class="mt-0.5 w-5 h-5 accent-[#F5B800] rounded"
              />
              <span class="text-[13px] text-[#5E5E64] leading-snug">
                I agree to blimi's
                <a routerLink="/profile/legal/terms" class="text-[#8A5E00] font-semibold underline">
                  Terms of Service
                </a>
                and
                <a routerLink="/profile/legal/privacy" class="text-[#8A5E00] font-semibold underline">
                  Privacy Policy
                </a>.
              </span>
            </label>
            @if (form.controls.agreeTerms.touched && form.controls.agreeTerms.invalid) {
              <p class="text-[12px] text-[#D64545]">Please accept the terms and privacy agreement.</p>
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
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-bold transition-colors mt-2 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">person_add</mat-icon>
              <span>{{ submitting() ? 'Creating account...' : 'Create account' }}</span>
            </button>
          </form>

          <p class="text-center text-[14px] text-[#5E5E64] mt-6">
            Already have an account?
            <a routerLink="/login" class="font-semibold text-[#8A5E00] hover:underline ml-1">Log in</a>
          </p>
        </div>
      } @else {
        <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4 mt-4">
          <div class="w-12 h-12 rounded-[14px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
            <mat-icon>mark_email_read</mat-icon>
          </div>
          <div>
            <h1 class="text-[22px] font-bold text-[#111113]">Verify your email</h1>
            <p class="text-[14px] text-[#5E5E64] mt-1">
              Enter the verification code sent to <strong class="text-[#111113]">{{ pendingVerificationEmail() }}</strong>.
            </p>
          </div>

          <form [formGroup]="otpForm" (ngSubmit)="verifyEmailOtp()" class="space-y-3">
            <div>
              <label for="reg-otp" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Verification code
              </label>
              <input
                id="reg-otp"
                type="text"
                formControlName="token"
                placeholder="Enter code from your email"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
            </div>

            @if (errorMessage()) {
              <div class="p-3 rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[13px]">
                {{ errorMessage() }}
              </div>
            }

            <button
              type="submit"
              [disabled]="verifying()"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">verified</mat-icon>
              <span>{{ verifying() ? 'Verifying...' : 'Verify & continue' }}</span>
            </button>

            <button
              type="button"
              (click)="continueToLogin()"
              class="w-full h-[46px] rounded-[12px] border border-[#E6E6DF] text-[#5E5E64] text-[13px] font-semibold"
            >
              Go to login
            </button>
          </form>
        </section>
      }
    </main>
  `,
})
export class RegisterPage {
  private readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  readonly showPass = signal(false);
  readonly mismatchError = signal(false);
  readonly submitting = signal(false);
  readonly verifying = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly pendingVerificationEmail = signal<string | null>(null);
  private pendingPassword = '';

  readonly form = new FormGroup({
    fullName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', [Validators.required, Validators.minLength(7)]),
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirmPassword: new FormControl('', [Validators.required]),
    agreeTerms: new FormControl(false, [Validators.requiredTrue]),
  });

  readonly otpForm = new FormGroup({
    token: new FormControl('', [Validators.required]),
  });

  async submit(): Promise<void> {
    this.mismatchError.set(false);
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const {fullName, email, phone, password, confirmPassword} = this.form.getRawValue();
    if (password !== confirmPassword) {
      this.mismatchError.set(true);
      return;
    }

    const cleanName = (fullName ?? '').trim();
    const parts = cleanName.split(/\s+/).filter(Boolean);
    const firstName = parts[0] ?? cleanName;
    const lastName = parts.slice(1).join(' ') || firstName;
    const cleanEmail = (email ?? '').trim();
    const cleanPassword = password ?? '';

    this.submitting.set(true);
    try {
      const res = await this.store.registerWithCustomerApi({
        email: cleanEmail,
        password: cleanPassword,
        first_name: firstName,
        last_name: lastName,
        display_name: cleanName,
        phone: (phone ?? '').trim() || undefined,
      });

      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Could not create account.');
        return;
      }

      if (res.emailVerificationRequired) {
        this.pendingPassword = cleanPassword;
        this.pendingVerificationEmail.set(cleanEmail);
        return;
      }

      await this.store.loginWithCustomerApi({
        email: cleanEmail,
        password: cleanPassword,
      });
      await this.router.navigateByUrl(
        this.store.addresses().length > 0 ? '/' : '/location-setup',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  async verifyEmailOtp(): Promise<void> {
    this.errorMessage.set(null);
    const email = this.pendingVerificationEmail();
    if (!email || this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }
    const token = (this.otpForm.value.token ?? '').trim();
    this.verifying.set(true);
    try {
      const verifyRes = await this.store.verifyEmailWithCustomerApi(email, token);
      if (!verifyRes.ok) {
        this.errorMessage.set(verifyRes.error ?? 'Invalid verification token.');
        return;
      }
      if (this.pendingPassword) {
        const loginRes = await this.store.loginWithCustomerApi({
          email,
          password: this.pendingPassword,
        });
        if (loginRes.ok) {
          await this.router.navigateByUrl(
            this.store.addresses().length > 0 ? '/' : '/location-setup',
          );
          return;
        }
      }
      await this.router.navigateByUrl('/login');
    } finally {
      this.verifying.set(false);
    }
  }

  continueToLogin(): void {
    void this.router.navigateByUrl('/login');
  }
}
