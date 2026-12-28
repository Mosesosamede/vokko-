import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

type SignupField =
  | 'firstName'
  | 'lastName'
  | 'displayName'
  | 'email'
  | 'phone'
  | 'password'
  | 'confirmPassword';

const FIELD_ORDER: SignupField[] = [
  'firstName',
  'lastName',
  'displayName',
  'email',
  'phone',
  'password',
  'confirmPassword',
];

const FIELD_INPUT_IDS: Record<SignupField, string> = {
  firstName: 'reg-first-name',
  lastName: 'reg-last-name',
  displayName: 'reg-display-name',
  email: 'reg-email',
  phone: 'reg-phone',
  password: 'reg-pass',
  confirmPassword: 'reg-confirm',
};

function optionalMinLength(min: number) {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = typeof control.value === 'string' ? control.value.trim() : '';
    if (!raw) return null;
    return raw.length >= min ? null : {minlength: {requiredLength: min, actualLength: raw.length}};
  };
}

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

          @if (store.isOffline()) {
            <div class="mt-4 p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
              <span>You are offline. Reconnect to create your account.</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-2.5">
            <!-- First name -->
            @if (activeField() === 'firstName') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-first-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  First name
                </label>
                <div class="flex items-center gap-2">
                  <input
                    id="reg-first-name"
                    type="text"
                    formControlName="firstName"
                    placeholder="e.g. Ada"
                    autocomplete="given-name"
                    (keydown.enter)="onEnter($event, 'firstName')"
                    class="flex-1 h-[46px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                  />
                  <button
                    type="button"
                    (click)="advanceField('firstName')"
                    aria-label="Next field"
                    class="h-[46px] w-[46px] shrink-0 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black flex items-center justify-center transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">arrow_forward</mat-icon>
                  </button>
                </div>
                @if (form.controls.firstName.touched && form.controls.firstName.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Please enter your first name.</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('firstName')"
                [class]="collapsedClass('firstName')"
              >
                @if (hasValue('firstName')) {
                  <span class="text-[14px] font-medium text-[#111113] truncate">{{ closedValue('firstName') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">First name</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <!-- Last name -->
            @if (activeField() === 'lastName') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-last-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  Last name
                </label>
                <div class="flex items-center gap-2">
                  <input
                    id="reg-last-name"
                    type="text"
                    formControlName="lastName"
                    placeholder="e.g. Obi"
                    autocomplete="family-name"
                    (keydown.enter)="onEnter($event, 'lastName')"
                    class="flex-1 h-[46px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                  />
                  <button
                    type="button"
                    (click)="advanceField('lastName')"
                    aria-label="Next field"
                    class="h-[46px] w-[46px] shrink-0 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black flex items-center justify-center transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">arrow_forward</mat-icon>
                  </button>
                </div>
                @if (form.controls.lastName.touched && form.controls.lastName.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Please enter your last name.</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('lastName')"
                [class]="collapsedClass('lastName')"
              >
                @if (hasValue('lastName')) {
                  <span class="text-[14px] font-medium text-[#111113] truncate">{{ closedValue('lastName') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">Last name</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <!-- Display name (Username) -->
            @if (activeField() === 'displayName') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-display-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  Display name / Username
                </label>
                <div class="flex items-center gap-2">
                  <div class="relative flex-1">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 text-[#919198] font-semibold text-[14px]">&#64;</span>
                    <input
                      id="reg-display-name"
                      type="text"
                      formControlName="displayName"
                      placeholder="username"
                      autocomplete="username"
                      (keydown.enter)="onEnter($event, 'displayName')"
                      class="w-full h-[46px] pl-7 pr-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                    />
                  </div>
                  <button
                    type="button"
                    (click)="advanceField('displayName')"
                    aria-label="Next field"
                    class="h-[46px] w-[46px] shrink-0 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black flex items-center justify-center transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">arrow_forward</mat-icon>
                  </button>
                </div>
                @if (form.controls.displayName.touched && form.controls.displayName.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Please enter a username (at least 2 characters).</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('displayName')"
                [class]="collapsedClass('displayName')"
              >
                @if (hasValue('displayName')) {
                  <span class="text-[14px] font-medium text-[#111113] truncate">{{ closedValue('displayName') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">Display name / Username</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <!-- Email -->
            @if (activeField() === 'email') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-email" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  Email address
                </label>
                <div class="flex items-center gap-2">
                  <input
                    id="reg-email"
                    type="email"
                    formControlName="email"
                    placeholder="name@example.com"
                    autocomplete="email"
                    (keydown.enter)="onEnter($event, 'email')"
                    class="flex-1 h-[46px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                  />
                  <button
                    type="button"
                    (click)="advanceField('email')"
                    aria-label="Next field"
                    class="h-[46px] w-[46px] shrink-0 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black flex items-center justify-center transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">arrow_forward</mat-icon>
                  </button>
                </div>
                @if (form.controls.email.touched && form.controls.email.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Enter a valid email address.</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('email')"
                [class]="collapsedClass('email')"
              >
                @if (hasValue('email')) {
                  <span class="text-[14px] font-medium text-[#111113] truncate">{{ closedValue('email') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">Email address</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <!-- Phone (optional) -->
            @if (activeField() === 'phone') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-phone" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  Phone number <span class="text-[#919198] font-normal">(optional)</span>
                </label>
                <div class="flex items-center gap-2">
                  <input
                    id="reg-phone"
                    type="tel"
                    formControlName="phone"
                    placeholder="+234 800 000 0000"
                    autocomplete="tel"
                    (keydown.enter)="onEnter($event, 'phone')"
                    class="flex-1 h-[46px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                  />
                  <button
                    type="button"
                    (click)="advanceField('phone')"
                    aria-label="Next field"
                    class="h-[46px] w-[46px] shrink-0 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black flex items-center justify-center transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">arrow_forward</mat-icon>
                  </button>
                </div>
                @if (form.controls.phone.touched && form.controls.phone.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Enter a valid phone number or leave it blank.</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('phone')"
                [class]="collapsedClass('phone')"
              >
                @if (hasValue('phone')) {
                  <span class="text-[14px] font-medium text-[#111113] truncate">{{ closedValue('phone') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">Phone number (optional)</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <!-- Password -->
            @if (activeField() === 'password') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-pass" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  Password
                </label>
                <div class="flex items-center gap-2">
                  <div class="relative flex-1">
                    <input
                      id="reg-pass"
                      [type]="showPass() ? 'text' : 'password'"
                      formControlName="password"
                      placeholder="Minimum 8 characters"
                      autocomplete="new-password"
                      (keydown.enter)="onEnter($event, 'password')"
                      class="w-full h-[46px] pl-3 pr-11 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                    />
                    <button
                      type="button"
                      (click)="showPass.set(!showPass())"
                      aria-label="Toggle password visibility"
                      class="absolute right-0.5 top-0.5 min-h-[42px] min-w-[42px] flex items-center justify-center text-[#5E5E64]"
                    >
                      <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">
                        {{ showPass() ? 'visibility_off' : 'visibility' }}
                      </mat-icon>
                    </button>
                  </div>
                  <button
                    type="button"
                    (click)="advanceField('password')"
                    aria-label="Next field"
                    class="h-[46px] w-[46px] shrink-0 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black flex items-center justify-center transition-colors"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">arrow_forward</mat-icon>
                  </button>
                </div>
                @if (form.controls.password.touched && form.controls.password.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Password must be at least 8 characters.</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('password')"
                [class]="collapsedClass('password')"
              >
                @if (hasValue('password')) {
                  <span class="text-[14px] font-medium text-[#111113] tracking-widest truncate">{{ closedValue('password') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">Password</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <!-- Confirm password -->
            @if (activeField() === 'confirmPassword') {
              <div class="rounded-[14px] bg-white border border-[#F5B800] p-3.5 shadow-sm transition-all duration-200">
                <label for="reg-confirm" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                  Confirm password
                </label>
                <div class="relative">
                  <input
                    id="reg-confirm"
                    [type]="showPass() ? 'text' : 'password'"
                    formControlName="confirmPassword"
                    placeholder="Re-enter password"
                    autocomplete="new-password"
                    class="w-full h-[46px] pl-3 pr-11 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                  />
                  <button
                    type="button"
                    (click)="showPass.set(!showPass())"
                    aria-label="Toggle password visibility"
                    class="absolute right-0.5 top-0.5 min-h-[42px] min-w-[42px] flex items-center justify-center text-[#5E5E64]"
                  >
                    <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">
                      {{ showPass() ? 'visibility_off' : 'visibility' }}
                    </mat-icon>
                  </button>
                </div>
                @if (mismatchError()) {
                  <p class="text-[12px] text-[#D64545] mt-1.5">Passwords do not match.</p>
                }
              </div>
            } @else {
              <button
                type="button"
                (click)="openField('confirmPassword')"
                [class]="collapsedClass('confirmPassword')"
              >
                @if (hasValue('confirmPassword')) {
                  <span class="text-[14px] font-medium text-[#111113] tracking-widest truncate">{{ closedValue('confirmPassword') }}</span>
                } @else {
                  <span class="text-[14px] text-[#919198] truncate">Confirm password</span>
                }
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#919198] shrink-0">edit</mat-icon>
              </button>
            }

            <label class="flex items-start gap-2.5 pt-2 cursor-pointer">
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
              Check your inbox for a verification email sent to <strong class="text-[#111113]">{{ pendingVerificationEmail() }}</strong>. Open its link to verify. If your email template sends a code, you can enter it below.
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

            @if (resendSuccess()) {
              <div
                role="status"
                class="p-3 rounded-[12px] bg-[#FEF9E2] border border-[#FDE68A] text-[#16834A] text-[13px] flex items-center gap-2"
              >
                <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">check_circle</mat-icon>
                <span>{{ resendSuccess() }}</span>
              </div>
            }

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
              (click)="resendVerificationEmail()"
              [disabled]="resending() || resendCooldown() > 0"
              class="w-full h-[46px] rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[13px] font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">refresh</mat-icon>
              <span>
                {{
                  resending()
                    ? 'Sending...'
                    : resendCooldown() > 0
                      ? 'Resend email in ' + resendCooldown() + 's'
                      : 'Resend verification email'
                }}
              </span>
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
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly showPass = signal(false);
  readonly mismatchError = signal(false);
  readonly submitting = signal(false);
  readonly verifying = signal(false);
  readonly resending = signal(false);
  readonly resendCooldown = signal(0);
  readonly resendSuccess = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly pendingVerificationEmail = signal<string | null>(null);
  readonly activeField = signal<SignupField>('firstName');
  private pendingPassword = '';
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  readonly form = new FormGroup({
    firstName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    lastName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    displayName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', [optionalMinLength(7)]),
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirmPassword: new FormControl('', [Validators.required]),
    agreeTerms: new FormControl(false, [Validators.requiredTrue]),
  });

  readonly otpForm = new FormGroup({
    token: new FormControl('', [Validators.required]),
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.cooldownTimer) {
        clearInterval(this.cooldownTimer);
      }
    });
  }

  openField(field: SignupField): void {
    const prev = this.activeField();
    if (prev !== field) {
      this.form.controls[prev].markAsTouched();
    }
    this.activeField.set(field);
    this.focusField(field);
  }

  advanceField(field: SignupField): void {
    this.form.controls[field].markAsTouched();
    const idx = FIELD_ORDER.indexOf(field);
    const next = FIELD_ORDER[idx + 1];
    if (next) {
      this.activeField.set(next);
      this.focusField(next);
    }
  }

  onEnter(event: Event, field: SignupField): void {
    event.preventDefault();
    this.advanceField(field);
  }

  hasValue(field: SignupField): boolean {
    const val = (this.form.controls[field].value ?? '').trim();
    return val.length > 0;
  }

  closedValue(field: SignupField): string {
    const val = (this.form.controls[field].value ?? '').trim();
    if (field === 'displayName') {
      const cleaned = val.replace(/^@+/, '');
      return cleaned ? `@${cleaned}` : val;
    }
    if (field === 'password' || field === 'confirmPassword') {
      return '•'.repeat(Math.min(Math.max(val.length, 6), 16));
    }
    return val;
  }

  collapsedClass(field: SignupField): string {
    const ctrl = this.form.controls[field];
    const invalid = ctrl.touched && (ctrl.invalid || (field === 'confirmPassword' && this.mismatchError()));
    const borderClass = invalid
      ? 'border-[#D64545] bg-[#FDECEC]/40'
      : 'border-[#E6E6DF] bg-white hover:border-[#F5B800]/60';
    return `w-full h-[46px] px-3.5 rounded-[12px] border flex items-center justify-between gap-2 text-left transition-all duration-200 ${borderClass}`;
  }

  private focusField(field: SignupField): void {
    if (typeof document === 'undefined') return;
    const id = FIELD_INPUT_IDS[field];
    setTimeout(() => {
      document.getElementById(id)?.focus();
    }, 0);
  }

  async submit(): Promise<void> {
    this.mismatchError.set(false);
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const firstInvalid = FIELD_ORDER.find((f) => this.form.controls[f].invalid);
      if (firstInvalid) {
        this.activeField.set(firstInvalid);
        this.focusField(firstInvalid);
      }
      return;
    }
    const {firstName, lastName, displayName, email, phone, password, confirmPassword} =
      this.form.getRawValue();
    if (password !== confirmPassword) {
      this.mismatchError.set(true);
      this.activeField.set('confirmPassword');
      this.focusField('confirmPassword');
      return;
    }

    const cleanFirstName = (firstName ?? '').trim();
    const cleanLastName = (lastName ?? '').trim();
    const cleanDisplayName = (displayName ?? '').trim().replace(/^@+/, '');
    const cleanEmail = (email ?? '').trim();
    const cleanPhone = (phone ?? '').trim();
    const cleanPassword = password ?? '';

    this.submitting.set(true);
    try {
      const res = await this.store.registerWithCustomerApi({
        email: cleanEmail,
        password: cleanPassword,
        first_name: cleanFirstName,
        last_name: cleanLastName,
        display_name: cleanDisplayName,
        phone: cleanPhone || undefined,
      });

      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Could not create account.');
        return;
      }

      if (res.emailVerificationRequired) {
        this.pendingPassword = cleanPassword;
        this.pendingVerificationEmail.set(cleanEmail);
        this.startResendCooldown(30);
        return;
      }

      const loginRes = await this.store.loginWithCustomerApi({
        email: cleanEmail,
        password: cleanPassword,
      });
      if (!loginRes.ok) {
        this.errorMessage.set(loginRes.error ?? 'Your account was created. Please log in to continue.');
        return;
      }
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

  async resendVerificationEmail(): Promise<void> {
    const email = this.pendingVerificationEmail();
    if (!email || this.resending() || this.resendCooldown() > 0) return;
    this.errorMessage.set(null);
    this.resendSuccess.set(null);
    this.resending.set(true);
    try {
      const res = await this.store.resendVerificationEmailWithCustomerApi(email);
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Could not resend verification email.');
        return;
      }
      this.resendSuccess.set(res.message ?? 'Verification email sent.');
      this.startResendCooldown(45);
    } finally {
      this.resending.set(false);
    }
  }

  private startResendCooldown(seconds: number): void {
    this.resendCooldown.set(seconds);
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
    this.cooldownTimer = setInterval(() => {
      const next = this.resendCooldown() - 1;
      if (next <= 0) {
        this.resendCooldown.set(0);
        if (this.cooldownTimer) {
          clearInterval(this.cooldownTimer);
          this.cooldownTimer = null;
        }
      } else {
        this.resendCooldown.set(next);
      }
    }, 1000);
  }

  continueToLogin(): void {
    void this.router.navigateByUrl('/login');
  }
}
