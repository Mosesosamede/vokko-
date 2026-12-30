import {ChangeDetectionStrategy, Component, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {formatApiErrorMessage} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Settings" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-6">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Reconnect to change your password or push notification setup.</span>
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

        <!-- Push notifications (FCM) -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-[17px] font-semibold text-[#111113]">Push notifications</h2>
            <span class="text-[12px] font-semibold text-[#8A5E00]">
              {{ pushPermissionLabel() }}
            </span>
          </div>
          <p class="text-[13px] text-[#5E5E64]">
            @switch (store.pushNotifications.registrationStatus()) {
              @case ('registered') {
                This device is registered for live booking and rider push notifications.
              }
              @case ('permission_denied') {
                Browser notifications are blocked. Allow notifications in site settings and retry.
              }
              @case ('not_configured') {
                Server push notifications or web messaging runtime is not configured yet.
              }
              @case ('unsupported') {
                This browser does not support Web Push notifications.
              }
              @default {
                Enable browser notifications for instant booking, offer, and rider updates.
              }
            }
          </p>

          @if (store.pushNotifications.statusMessage(); as msg) {
            <p class="text-[12px] text-[#5E5E64] bg-[#FAFAF7] border border-[#E6E6DF] rounded-[10px] p-2.5">
              {{ msg }}
            </p>
          }

          @if (store.customerApi.hasLiveSession()) {
            <div class="space-y-2 pt-1">
              @if (store.pushNotifications.registrationStatus() === 'registered') {
                <button
                  type="button"
                  [disabled]="store.pushNotifications.busy()"
                  (click)="disablePush()"
                  class="w-full h-[44px] rounded-[12px] border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold disabled:opacity-60"
                >
                  {{ store.pushNotifications.busy() ? 'Updating...' : 'Disable push on this device' }}
                </button>
              } @else {
                <button
                  type="button"
                  [disabled]="store.pushNotifications.busy() || store.pushNotifications.permission() === 'unsupported'"
                  (click)="enablePush()"
                  class="w-full h-[44px] rounded-[12px] bg-[#F5B800] text-black text-[13px] font-semibold disabled:opacity-60"
                >
                  {{ store.pushNotifications.busy() ? 'Enabling...' : 'Enable push notifications' }}
                </button>
              }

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

        <!-- Notification alert preferences -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
          <div>
            <h2 class="text-[17px] font-semibold text-[#111113]">Notification alert filters</h2>
            <p class="text-[12px] text-[#5E5E64] mt-0.5">
              Saved on this device. Backend preference sync requires a notification-preferences endpoint.
            </p>
          </div>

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
        </section>

        <!-- Account & Addresses -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] divide-y divide-[#E6E6DF] overflow-hidden">
          <a
            routerLink="/profile/edit"
            class="min-h-[54px] px-5 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors"
          >
            <span class="text-[14px] font-medium text-[#111113]">Edit personal information &amp; username</span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>
          <a
            routerLink="/profile/addresses"
            class="min-h-[54px] px-5 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors"
          >
            <span class="text-[14px] font-medium text-[#111113]">Saved pickup &amp; return addresses</span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>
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

        <!-- Privacy & Auth -->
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
              (click)="showDeleteInfo.set(true)"
              class="w-full h-[48px] rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[14px] font-semibold"
            >
              Request account deletion
            </button>
          </div>
        </section>
      </main>

      @if (showDeleteInfo()) {
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Account deletion unavailable"
          class="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-5"
        >
          <div class="w-full max-w-sm bg-white rounded-[24px] p-5 space-y-4">
            <h3 class="text-[18px] font-bold text-[#111113]">Account deletion unavailable</h3>
            <p class="text-[14px] text-[#5E5E64] leading-relaxed">
              Self-service account deletion is not enabled yet because the backend account-deletion endpoint is not available. We will never claim your account was deleted when it was only signed out.
            </p>
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="showDeleteInfo.set(false)"
                class="flex-1 h-12 rounded-[12px] border border-[#E6E6DF] text-[14px] font-semibold"
              >
                Close
              </button>
              <button
                type="button"
                (click)="logout()"
                class="flex-1 h-12 rounded-[12px] bg-[#111113] text-white text-[14px] font-semibold"
              >
                Log out instead
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class SettingsPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly passwordSaved = signal(false);
  readonly passwordError = signal<string | null>(null);
  readonly updatingPassword = signal(false);
  readonly testingPush = signal(false);
  readonly testPushMessage = signal<string | null>(null);
  readonly showDeleteInfo = signal(false);

  readonly passwordForm = new FormGroup({
    next: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirm: new FormControl('', [Validators.required]),
  });

  ngOnInit(): void {
    void this.store.pushNotifications.loadConfig();
  }

  pushPermissionLabel(): string {
    switch (this.store.pushNotifications.permission()) {
      case 'granted':
        return 'Allowed';
      case 'denied':
        return 'Blocked';
      case 'unsupported':
        return 'Unsupported';
      default:
        return 'Not enabled';
    }
  }

  async enablePush(): Promise<void> {
    await this.store.pushNotifications.requestPermissionAndRegister();
  }

  async disablePush(): Promise<void> {
    await this.store.pushNotifications.removeDeviceToken();
  }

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
      await this.store.refreshNotifications();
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
    this.showDeleteInfo.set(false);
    await this.store.logout();
    await this.router.navigateByUrl('/login');
  }
}
