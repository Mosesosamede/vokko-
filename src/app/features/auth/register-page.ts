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
    <main class="min-h-screen bg-[#F8FAF9] px-5 py-6 max-w-md mx-auto">
      <div class="flex items-center justify-between mb-5">
        <a
          routerLink="/login"
          aria-label="Back to login"
          class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#17211D] hover:bg-[#E6F4EF]"
        >
          <mat-icon>arrow_back</mat-icon>
        </a>
        <span class="text-[20px] font-extrabold tracking-tight text-[#087F5B]">Vokko</span>
        <div class="w-10"></div>
      </div>

      <h1 class="text-[26px] font-bold text-[#17211D]">Create your account.</h1>
      <p class="text-[14px] text-[#75827C] mt-1">
        Book trusted home, laundry, and office care professionals.
      </p>

      <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-4">
        <div>
          <label for="reg-name" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            formControlName="fullName"
            placeholder="e.g. Tolu Adeyemi"
            class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
          />
          @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
            <p class="text-[12px] text-[#D64545] mt-1">Please enter your full name.</p>
          }
        </div>

        <div>
          <label for="reg-email" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            formControlName="email"
            placeholder="name@example.com"
            class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
          />
          @if (form.controls.email.touched && form.controls.email.invalid) {
            <p class="text-[12px] text-[#D64545] mt-1">Enter a valid email address.</p>
          }
        </div>

        <div>
          <label for="reg-phone" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
            Phone number
          </label>
          <input
            id="reg-phone"
            type="tel"
            formControlName="phone"
            placeholder="+234 800 000 0000"
            class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
          />
          @if (form.controls.phone.touched && form.controls.phone.invalid) {
            <p class="text-[12px] text-[#D64545] mt-1">Enter your phone number.</p>
          }
        </div>

        <div>
          <label for="reg-pass" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
            Password
          </label>
          <div class="relative">
            <input
              id="reg-pass"
              [type]="showPass() ? 'text' : 'password'"
              formControlName="password"
              placeholder="Minimum 6 characters"
              class="w-full h-[52px] pl-3.5 pr-12 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
            />
            <button
              type="button"
              (click)="showPass.set(!showPass())"
              aria-label="Toggle password visibility"
              class="absolute right-1 top-1 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#75827C]"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">
                {{ showPass() ? 'visibility_off' : 'visibility' }}
              </mat-icon>
            </button>
          </div>
        </div>

        <div>
          <label for="reg-confirm" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
            Confirm password
          </label>
          <input
            id="reg-confirm"
            [type]="showPass() ? 'text' : 'password'"
            formControlName="confirmPassword"
            placeholder="Re-enter password"
            class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
          />
          @if (mismatchError()) {
            <p class="text-[12px] text-[#D64545] mt-1">Passwords do not match.</p>
          }
        </div>

        <label class="flex items-start gap-2.5 pt-1 cursor-pointer">
          <input
            type="checkbox"
            formControlName="agreeTerms"
            class="mt-0.5 w-5 h-5 accent-[#087F5B] rounded"
          />
          <span class="text-[13px] text-[#75827C] leading-snug">
            I agree to Vokko's
            <a routerLink="/profile/legal/terms" class="text-[#087F5B] font-semibold underline">
              Terms of Service
            </a>
            and
            <a routerLink="/profile/legal/privacy" class="text-[#087F5B] font-semibold underline">
              Privacy Policy
            </a>.
          </span>
        </label>
        @if (form.controls.agreeTerms.touched && form.controls.agreeTerms.invalid) {
          <p class="text-[12px] text-[#D64545]">Please accept the terms and privacy agreement.</p>
        }

        <button
          type="submit"
          class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors mt-2"
        >
          Create account
        </button>
      </form>

      <p class="text-center text-[14px] text-[#75827C] mt-6">
        Already have an account?
        <a routerLink="/login" class="font-semibold text-[#087F5B] hover:underline ml-1">Log in</a>
      </p>
    </main>
  `,
})
export class RegisterPage {
  private readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  readonly showPass = signal(false);
  readonly mismatchError = signal(false);

  readonly form = new FormGroup({
    fullName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', [Validators.required, Validators.minLength(7)]),
    password: new FormControl('', [Validators.required, Validators.minLength(6)]),
    confirmPassword: new FormControl('', [Validators.required]),
    agreeTerms: new FormControl(false, [Validators.requiredTrue]),
  });

  submit(): void {
    this.mismatchError.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const {fullName, email, phone, password, confirmPassword} = this.form.value;
    if (password !== confirmPassword) {
      this.mismatchError.set(true);
      return;
    }
    this.store.register(fullName!, email!, phone!);
    this.router.navigateByUrl('/location-setup');
  }
}
