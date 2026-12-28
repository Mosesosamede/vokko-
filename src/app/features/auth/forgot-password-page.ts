import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-forgot-password-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#FAFAF7] px-5 py-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        <!-- Top Bar Navigation -->
        <div class="flex items-center justify-between mb-6">
          <button
            type="button"
            (click)="goBack()"
            aria-label="Go back to login"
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

        @if (!submitted()) {
          <!-- Reset Request Form View -->
          <div class="space-y-2">
            <div class="w-12 h-12 rounded-[14px] bg-[#FEF6D8] border border-[#FDE68A] text-[#8A5E00] flex items-center justify-center mb-4">
              <mat-icon class="!text-[26px] !w-[26px] !h-[26px]">lock_reset</mat-icon>
            </div>
            <h1 class="text-[26px] font-bold text-[#111113]">Forgot password?</h1>
            <p class="text-[14px] text-[#5E5E64] leading-relaxed">
              Enter your registered email address and we'll send you a link to reset your account password.
            </p>
          </div>

          @if (store.isOffline()) {
            <div class="mt-4 p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
              <span>You are offline. Reconnect to send a reset email.</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-7 space-y-4">
            <div>
              <label for="forgot-email" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Email address
              </label>
              <div class="relative">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#919198] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  mail_outline
                </mat-icon>
                <input
                  id="forgot-email"
                  type="email"
                  formControlName="email"
                  placeholder="name@example.com"
                  autocomplete="email"
                  class="w-full h-[52px] pl-10 pr-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113] placeholder:text-[#919198]"
                />
              </div>
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1.5 flex items-center gap-1">
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">error</mat-icon>
                  <span>Please enter a valid email address.</span>
                </p>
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
                <span>Sending reset link...</span>
              } @else {
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">send</mat-icon>
                <span>Send reset link</span>
              }
            </button>
          </form>
        } @else {
          <!-- Success Confirmation View -->
          <div class="space-y-4 pt-2">
            <div class="w-14 h-14 rounded-[16px] bg-[#EAF7EE] border border-[#BBE5C7] text-[#16834A] flex items-center justify-center">
              <mat-icon class="!text-[30px] !w-[30px] !h-[30px]">mark_email_read</mat-icon>
            </div>

            <div class="space-y-2">
              <h1 class="text-[24px] font-bold text-[#111113]">Check your email</h1>
              <p class="text-[14px] text-[#5E5E64] leading-relaxed">
                We've sent password reset instructions to:
              </p>
              <div class="p-3 rounded-[12px] bg-[#FEF6D8] border border-[#F5B800]/50 inline-block font-bold text-[14px] text-[#111113] break-all">
                {{ submittedEmail() }}
              </div>
            </div>

            <div class="p-4 rounded-[14px] bg-white border border-[#E6E6DF] space-y-2 text-[13px] text-[#5E5E64] leading-relaxed">
              <p class="flex items-start gap-2">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00] shrink-0 mt-0.5">info</mat-icon>
                <span>
                  Click the link inside the email to choose a new password. If you don't see it in your inbox, please check your spam folder.
                </span>
              </p>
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

            @if (resendFeedback()) {
              <div
                role="status"
                class="p-3 rounded-[12px] bg-[#FEF9E2] text-[#16834A] text-[13px] font-medium flex items-center gap-2"
              >
                <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">check_circle</mat-icon>
                <span>{{ resendFeedback() }}</span>
              </div>
            }

            <div class="pt-2 space-y-2.5">
              <a
                routerLink="/login"
                class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-bold transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">login</mat-icon>
                <span>Return to sign in</span>
              </a>

              <div class="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  (click)="resend()"
                  [disabled]="submitting() || resendCooldown() > 0"
                  class="min-h-[40px] text-[13px] font-semibold text-[#8A5E00] hover:underline disabled:opacity-50 inline-flex items-center gap-1"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
                  <span>
                    {{ resendCooldown() > 0 ? 'Resend in ' + resendCooldown() + 's' : 'Resend email' }}
                  </span>
                </button>

                <button
                  type="button"
                  (click)="useDifferentEmail()"
                  class="min-h-[40px] text-[13px] font-semibold text-[#5E5E64] hover:text-[#111113] hover:underline"
                >
                  Use different email
                </button>
              </div>
            </div>
          </div>
        }
      </div>

      <!-- Footer back link -->
      <div class="text-center pt-8 border-t border-[#E6E6DF]/80 mt-6">
        <p class="text-[14px] text-[#5E5E64]">
          Remember your password?
          <a routerLink="/login" class="font-semibold text-[#8A5E00] hover:underline ml-1">
            Back to sign in
          </a>
        </p>
      </div>
    </main>
  `,
})
export class ForgotPasswordPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly submittedEmail = signal('');
  readonly errorMessage = signal<string | null>(null);
  readonly resendFeedback = signal<string | null>(null);
  readonly resendCooldown = signal(0);

  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  readonly form = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
  });

  ngOnInit(): void {
    const emailParam = this.route.snapshot.queryParamMap.get('email');
    if (emailParam && emailParam.trim()) {
      this.form.controls.email.setValue(emailParam.trim());
    }

    this.destroyRef.onDestroy(() => {
      if (this.cooldownTimer) {
        clearInterval(this.cooldownTimer);
      }
    });
  }

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = (this.form.controls.email.value ?? '').trim();
    if (!email) return;

    this.submitting.set(true);
    try {
      const res = await this.store.forgotPasswordWithCustomerApi(email);
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to send reset instructions.');
        return;
      }
      this.submittedEmail.set(email);
      this.submitted.set(true);
      this.startCooldown(30);
    } finally {
      this.submitting.set(false);
    }
  }

  async resend(): Promise<void> {
    const email = this.submittedEmail();
    if (!email || this.resendCooldown() > 0 || this.submitting()) return;

    this.errorMessage.set(null);
    this.resendFeedback.set(null);
    this.submitting.set(true);
    try {
      const res = await this.store.forgotPasswordWithCustomerApi(email);
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to resend reset email.');
        return;
      }
      this.resendFeedback.set('A new reset link has been dispatched to your email.');
      this.startCooldown(45);
    } finally {
      this.submitting.set(false);
    }
  }

  useDifferentEmail(): void {
    this.submitted.set(false);
    this.errorMessage.set(null);
    this.resendFeedback.set(null);
  }

  private startCooldown(seconds: number): void {
    this.resendCooldown.set(seconds);
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
    }
    this.cooldownTimer = setInterval(() => {
      const current = this.resendCooldown();
      if (current <= 1) {
        this.resendCooldown.set(0);
        if (this.cooldownTimer) {
          clearInterval(this.cooldownTimer);
          this.cooldownTimer = null;
        }
      } else {
        this.resendCooldown.set(current - 1);
      }
    }, 1000);
  }

  goBack(): void {
    void this.router.navigateByUrl('/login');
  }
}
