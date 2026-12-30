import {ChangeDetectionStrategy, Component, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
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

        @if (store.isOffline()) {
          <div class="mt-4 p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Reconnect to sign in to your account.</span>
          </div>
        }

        @if (verifiedBanner()) {
          <div
            role="status"
            class="mt-4 p-3.5 rounded-[12px] bg-[#FEF9E2] border border-[#FDE68A] text-[#16834A] text-[13px] flex items-center gap-2"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">check_circle</mat-icon>
            <span>Email verified! You can sign in to your account now.</span>
          </div>
        }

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

          <div class="flex items-center justify-end gap-2">
            <a
              routerLink="/forgot-password"
              [queryParams]="form.controls.email.value ? {email: form.controls.email.value} : null"
              class="min-h-[44px] text-[13px] font-semibold text-[#8A5E00] hover:underline inline-flex items-center"
            >
              Forgot password?
            </a>
          </div>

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
export class LoginPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly showPassword = signal(false);
  readonly submitting = signal(false);
  readonly verifiedBanner = signal(false);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('verified') === '1') {
      this.verifiedBanner.set(true);
    }
  }

  readonly form = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)]),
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
      const returnUrl = this.getSafeReturnUrl();
      if (returnUrl) {
        await this.router.navigateByUrl(returnUrl);
        return;
      }
      const nextRoute = this.store.addresses().length > 0 ? '/' : '/location-setup';
      await this.router.navigateByUrl(nextRoute);
    } finally {
      this.submitting.set(false);
    }
  }

  private getSafeReturnUrl(): string | null {
    const raw = (this.route.snapshot.queryParamMap.get('returnUrl') ?? '').trim();
    if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
      return null;
    }
    const basePath = raw.split('?')[0].split('#')[0];
    if (
      basePath === '/login' ||
      basePath === '/register' ||
      basePath === '/forgot-password' ||
      basePath === '/reset-password' ||
      basePath === '/onboarding' ||
      basePath === '/splash'
    ) {
      return null;
    }
    return raw;
  }

  goBack(): void {
    this.router.navigateByUrl('/onboarding');
  }
}
