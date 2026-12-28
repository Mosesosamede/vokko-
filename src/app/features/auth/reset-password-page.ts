import {ChangeDetectionStrategy, Component, inject, OnInit, signal} from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const newPassword = group.get('newPassword')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!newPassword || !confirmPassword) return null;
  return newPassword === confirmPassword ? null : {passwordMismatch: true};
}

@Component({
  selector: 'app-reset-password-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#FAFAF7] px-5 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <div class="flex items-center justify-between mb-6">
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

        @if (store.isOffline()) {
          <div class="mb-4 p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Reconnect to update your password.</span>
          </div>
        }

        @if (checkingSession()) {
          <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-6 text-center space-y-2 mt-4">
            <mat-icon class="!text-[28px] !w-7 !h-7 text-[#8A5E00] animate-spin">sync</mat-icon>
            <p class="text-[14px] font-semibold text-[#111113]">Checking reset link...</p>
          </div>
        } @else if (!recoveryReady() && !completed()) {
          <div class="space-y-4 pt-2">
            <div class="w-12 h-12 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] flex items-center justify-center">
              <mat-icon class="!text-[26px] !w-[26px] !h-[26px]">link_off</mat-icon>
            </div>
            <div class="space-y-2">
              <h1 class="text-[24px] font-bold text-[#111113]">Reset link expired</h1>
              <p class="text-[14px] text-[#5E5E64] leading-relaxed">
                {{ errorMessage() || 'This password reset link is missing or has expired. Request a fresh link to continue.' }}
              </p>
            </div>
            <a
              routerLink="/forgot-password"
              class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-bold transition-colors flex items-center justify-center gap-2"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">lock_reset</mat-icon>
              <span>Request a new reset link</span>
            </a>
          </div>
        } @else if (!completed()) {
          <div class="space-y-2 mb-6">
            <div class="w-12 h-12 rounded-[14px] bg-[#FEF6D8] border border-[#FDE68A] text-[#8A5E00] flex items-center justify-center mb-4">
              <mat-icon class="!text-[26px] !w-[26px] !h-[26px]">vpn_key</mat-icon>
            </div>
            <h1 class="text-[26px] font-bold text-[#111113]">Create new password</h1>
            <p class="text-[14px] text-[#5E5E64] leading-relaxed">
              Your new password must be at least 8 characters long and different from your previous password.
            </p>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
            <div>
              <label for="reset-pass" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                New password
              </label>
              <div class="relative">
                <input
                  id="reset-pass"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="newPassword"
                  placeholder="At least 8 characters"
                  autocomplete="new-password"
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
              @if (form.controls.newPassword.touched && form.controls.newPassword.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1.5">Password must be at least 8 characters.</p>
              }
            </div>

            <div>
              <label for="reset-confirm" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Confirm new password
              </label>
              <div class="relative">
                <input
                  id="reset-confirm"
                  [type]="showConfirmPassword() ? 'text' : 'password'"
                  formControlName="confirmPassword"
                  placeholder="Re-enter your new password"
                  autocomplete="new-password"
                  class="w-full h-[52px] pl-3.5 pr-12 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113] placeholder:text-[#919198]"
                />
                <button
                  type="button"
                  (click)="showConfirmPassword.set(!showConfirmPassword())"
                  aria-label="Toggle password visibility"
                  class="absolute right-1 top-1 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5E5E64] hover:text-[#111113]"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">
                    {{ showConfirmPassword() ? 'visibility_off' : 'visibility' }}
                  </mat-icon>
                </button>
              </div>
              @if (form.hasError('passwordMismatch') && form.controls.confirmPassword.touched) {
                <p class="text-[12px] text-[#D64545] mt-1.5">Passwords do not match.</p>
              }
            </div>

            @if (errorMessage()) {
              <div
                role="alert"
                class="p-3.5 rounded-[12px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center gap-2"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">error_outline</mat-icon>
                <span>{{ errorMessage() }}</span>
              </div>
            }

            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 shadow-xs"
            >
              @if (submitting()) {
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px] animate-spin">sync</mat-icon>
                <span>Updating password...</span>
              } @else {
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">check</mat-icon>
                <span>Save new password</span>
              }
            </button>
          </form>
        } @else {
          <!-- Reset Completed State -->
          <div class="space-y-4 pt-2">
            <div class="w-14 h-14 rounded-[16px] bg-[#EAF7EE] border border-[#BBE5C7] text-[#16834A] flex items-center justify-center">
              <mat-icon class="!text-[30px] !w-[30px] !h-[30px]">check_circle</mat-icon>
            </div>

            <div class="space-y-2">
              <h1 class="text-[24px] font-bold text-[#111113]">Password updated!</h1>
              <p class="text-[14px] text-[#5E5E64] leading-relaxed">
                Your blimi account password has been successfully reset. You can now log in using your new credentials.
              </p>
            </div>

            <div class="pt-4">
              <a
                routerLink="/login"
                class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-bold transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">login</mat-icon>
                <span>Proceed to login</span>
              </a>
            </div>
          </div>
        }
      </div>

      <p class="text-center text-[14px] text-[#5E5E64] mt-8">
        Need assistance?
        <a routerLink="/profile/support" class="font-semibold text-[#8A5E00] hover:underline ml-1">
          Contact support
        </a>
      </p>
    </main>
  `,
})
export class ResetPasswordPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly checkingSession = signal(true);
  readonly recoveryReady = signal(false);
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly submitting = signal(false);
  readonly completed = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = new FormGroup(
    {
      newPassword: new FormControl('', [Validators.required, Validators.minLength(8)]),
      confirmPassword: new FormControl('', [Validators.required]),
    },
    {validators: [passwordMatchValidator]},
  );

  async ngOnInit(): Promise<void> {
    try {
      await this.store.customerApi.initializeSession();
      if (this.store.customerApi.hasLiveSession()) {
        this.recoveryReady.set(true);
        return;
      }
      if (typeof window === 'undefined') {
        return;
      }

      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const accessToken =
        this.route.snapshot.queryParamMap.get('access_token') || hashParams.get('access_token');
      const refreshToken =
        this.route.snapshot.queryParamMap.get('refresh_token') || hashParams.get('refresh_token');

      if (accessToken && refreshToken) {
        try {
          await this.store.customerApi.setSessionFromTokens(accessToken, refreshToken);
          this.recoveryReady.set(true);
        } catch {
          this.errorMessage.set('This password reset link is invalid or has expired. Request a new one.');
        }
      }
    } finally {
      this.checkingSession.set(false);
    }
  }

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const newPassword = this.form.controls.newPassword.value ?? '';
    this.submitting.set(true);
    try {
      const res = await this.store.resetPasswordWithCustomerApi(newPassword);
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to reset password. Please request a new link.');
        return;
      }
      this.completed.set(true);
    } finally {
      this.submitting.set(false);
    }
  }
}
