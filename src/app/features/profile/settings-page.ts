import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {formatApiErrorMessage} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Settings" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-6">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Reconnect to change your password or send a test notification.</span>
          </div>
        }

        <!-- Appearance -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#111113]">Appearance</h2>

          <button
            type="button"
            (click)="store.toggleDarkMode()"
            [attr.aria-pressed]="store.darkMode()"
            class="w-full min-h-[52px] flex items-center justify-between text-left"
          >
            <span class="flex items-center gap-3">
              <span class="w-9 h-9 rounded-[10px] bg-[#FEF6D8] flex items-center justify-center shrink-0">
                <mat-icon
                  class="!text-[19px] !w-[19px] !h-[19px]"
                  [class]="store.darkMode() ? 'text-[#FBBF24]' : 'text-[#8A5E00]'"
                >
                  {{ store.darkMode() ? 'dark_mode' : 'light_mode' }}
                </mat-icon>
              </span>
              <span>
                <span class="block text-[14px] font-medium text-[#111113]">Dark mode</span>
                <span class="block text-[12px] text-[#5E5E64]">
                  {{ store.darkMode() ? 'Obsidian-black & gold theme active' : 'Light canvas theme active' }}
                </span>
              </span>
            </span>
            <mat-icon [class]="store.darkMode() ? 'text-[#8A5E00]' : 'text-[#919198]'">
              {{ store.darkMode() ? 'toggle_on' : 'toggle_off' }}
            </mat-icon>
          </button>
        </section>

        <!-- Notification preferences -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#111113]">Notification preferences</h2>

          <div class="divide-y divide-[#E6E6DF]">
            <button
              type="button"
              (click)="togglePref('bookingUpdates')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#111113]">Booking status updates</span>
              <mat-icon [class]="store.profile().notifications.bookingUpdates ? 'text-[#8A5E00]' : 'text-[#919198]'">
                {{ store.profile().notifications.bookingUpdates ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="togglePref('newOffers')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#111113]">New provider offers</span>
              <mat-icon [class]="store.profile().notifications.newOffers ? 'text-[#8A5E00]' : 'text-[#919198]'">
                {{ store.profile().notifications.newOffers ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="togglePref('paymentReceipts')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#111113]">Payment receipts</span>
              <mat-icon [class]="store.profile().notifications.paymentReceipts ? 'text-[#8A5E00]' : 'text-[#919198]'">
                {{ store.profile().notifications.paymentReceipts ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="togglePref('promotions')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#111113]">Recurring care offers</span>
              <mat-icon [class]="store.profile().notifications.promotions ? 'text-[#8A5E00]' : 'text-[#919198]'">
                {{ store.profile().notifications.promotions ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>
          </div>

          @if (store.customerApi.hasLiveSession()) {
            <div class="pt-2 space-y-2">
              <button
                type="button"
                [disabled]="testingPush()"
                (click)="sendTestNotification()"
                class="w-full h-[44px] rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">notifications_active</mat-icon>
                <span>{{ testingPush() ? 'Sending test notification...' : 'Send test notification' }}</span>
              </button>
              @if (testPushMessage()) {
                <p class="text-[12px] text-[#5E5E64]">{{ testPushMessage() }}</p>
              }
            </div>
          }
        </section>

        <!-- Password & security -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4">
          <h2 class="text-[17px] font-semibold text-[#111113]">Password & security</h2>
          @if (passwordSaved()) {
            <p class="text-[13px] text-[#16834A] bg-[#FEF9E2] rounded-[10px] p-3">
              Your password has been updated.
            </p>
          }
          @if (passwordError()) {
            <p class="text-[13px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-3">
              {{ passwordError() }}
            </p>
          }
          <form [formGroup]="passwordForm" (ngSubmit)="updatePassword()" class="space-y-3">
            <input
              type="password"
              formControlName="next"
              placeholder="New password (min. 8 characters)"
              autocomplete="new-password"
              class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
            />
            <input
              type="password"
              formControlName="confirm"
              placeholder="Confirm new password"
              autocomplete="new-password"
              class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
            />
            <button
              type="submit"
              [disabled]="updatingPassword()"
              class="w-full h-[48px] rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">lock_reset</mat-icon>
              <span>{{ updatingPassword() ? 'Updating...' : 'Update password' }}</span>
            </button>
          </form>
        </section>

        <!-- Privacy & Danger Zone -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#111113]">Account privacy</h2>
          <p class="text-[13px] text-[#5E5E64] leading-relaxed">
            Your street address and contact details are only shared with a provider after you accept their offer.
          </p>

          <div class="pt-2 space-y-2.5">
            <button
              type="button"
              (click)="logout()"
              class="w-full h-[48px] rounded-[12px] border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold flex items-center justify-center gap-2"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">logout</mat-icon>
              <span>Log out</span>
            </button>
            <button
              type="button"
              (click)="showDeleteConfirm.set(true)"
              class="w-full h-[48px] rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[14px] font-semibold"
            >
              Delete account
            </button>
          </div>
        </section>
      </main>

      @if (showDeleteConfirm()) {
        <div class="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-5">
          <div class="w-full max-w-sm bg-white rounded-[24px] p-5 space-y-4">
            <h3 class="text-[18px] font-bold text-[#111113]">Delete your blimi account?</h3>
            <p class="text-[14px] text-[#5E5E64]">
              This will deactivate your customer profile and clear saved preferences.
            </p>
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="showDeleteConfirm.set(false)"
                class="flex-1 h-12 rounded-[12px] border border-[#E6E6DF] text-[14px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="confirmDelete()"
                class="flex-1 h-12 rounded-[12px] bg-[#D64545] text-white text-[14px] font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class SettingsPage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly passwordSaved = signal(false);
  readonly passwordError = signal<string | null>(null);
  readonly updatingPassword = signal(false);
  readonly testingPush = signal(false);
  readonly testPushMessage = signal<string | null>(null);
  readonly showDeleteConfirm = signal(false);

  readonly passwordForm = new FormGroup({
    next: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirm: new FormControl('', [Validators.required]),
  });

  togglePref(key: 'bookingUpdates' | 'newOffers' | 'paymentReceipts' | 'promotions'): void {
    const curr = this.store.profile().notifications;
    this.store.updateProfile({
      notifications: {
        ...curr,
        [key]: !curr[key],
      },
    });
  }

  async sendTestNotification(): Promise<void> {
    this.testPushMessage.set(null);
    this.testingPush.set(true);
    try {
      const res = await this.store.customerApi.sendTestPush({
        title: 'blimi test notification',
        body: 'Notifications are connected for your customer account.',
      });
      await this.store.syncCustomerSessionData();
      this.testPushMessage.set(`Notification sent (${res.pushStatus.status}).`);
    } catch (err: unknown) {
      this.testPushMessage.set(formatApiErrorMessage(err, 'Unable to send test notification.'));
    } finally {
      this.testingPush.set(false);
    }
  }

  async updatePassword(): Promise<void> {
    this.passwordSaved.set(false);
    this.passwordError.set(null);
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.passwordError.set('Enter and confirm a new password (min. 8 characters).');
      return;
    }
    const nextPassword = this.passwordForm.value.next ?? '';
    const confirmPassword = this.passwordForm.value.confirm ?? '';
    if (nextPassword !== confirmPassword) {
      this.passwordError.set('Passwords do not match.');
      return;
    }
    if (!this.store.customerApi.hasLiveSession()) {
      this.passwordError.set('Sign in again before changing your password.');
      return;
    }
    this.updatingPassword.set(true);
    try {
      const res = await this.store.resetPasswordWithCustomerApi(nextPassword);
      if (!res.ok) {
        this.passwordError.set(res.error ?? 'Unable to update password.');
        return;
      }
      this.passwordForm.reset();
      this.passwordSaved.set(true);
    } finally {
      this.updatingPassword.set(false);
    }
  }

  async logout(): Promise<void> {
    await this.store.logout();
    await this.router.navigateByUrl('/login');
  }

  async confirmDelete(): Promise<void> {
    this.showDeleteConfirm.set(false);
    await this.store.logout();
    await this.router.navigateByUrl('/register');
  }
}
