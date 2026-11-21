import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-14">
      <app-vokko-header title="Settings" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-6">
        <!-- Notification preferences -->
        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#17211D]">Notification preferences</h2>

          <div class="divide-y divide-[#E8EEEB]">
            <button
              type="button"
              (click)="togglePref('bookingUpdates')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#17211D]">Booking status updates</span>
              <mat-icon [class]="store.profile().notifications.bookingUpdates ? 'text-[#087F5B]' : 'text-[#A0AAA5]'">
                {{ store.profile().notifications.bookingUpdates ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="togglePref('newOffers')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#17211D]">New provider offers</span>
              <mat-icon [class]="store.profile().notifications.newOffers ? 'text-[#087F5B]' : 'text-[#A0AAA5]'">
                {{ store.profile().notifications.newOffers ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="togglePref('paymentReceipts')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#17211D]">Payment receipts</span>
              <mat-icon [class]="store.profile().notifications.paymentReceipts ? 'text-[#087F5B]' : 'text-[#A0AAA5]'">
                {{ store.profile().notifications.paymentReceipts ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>

            <button
              type="button"
              (click)="togglePref('promotions')"
              class="w-full min-h-[52px] flex items-center justify-between text-left"
            >
              <span class="text-[14px] font-medium text-[#17211D]">Recurring care offers</span>
              <mat-icon [class]="store.profile().notifications.promotions ? 'text-[#087F5B]' : 'text-[#A0AAA5]'">
                {{ store.profile().notifications.promotions ? 'toggle_on' : 'toggle_off' }}
              </mat-icon>
            </button>
          </div>
        </section>

        <!-- Password & security -->
        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-4">
          <h2 class="text-[17px] font-semibold text-[#17211D]">Password & security</h2>
          @if (passwordSaved()) {
            <p class="text-[13px] text-[#16834A] bg-[#E9F7EF] rounded-[10px] p-3">
              Your password has been updated.
            </p>
          }
          <form [formGroup]="passwordForm" (ngSubmit)="updatePassword()" class="space-y-3">
            <input
              type="password"
              formControlName="current"
              placeholder="Current password"
              class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
            />
            <input
              type="password"
              formControlName="next"
              placeholder="New password (min. 6 characters)"
              class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
            />
            <button
              type="submit"
              class="w-full h-[48px] rounded-[12px] bg-[#E6F4EF] text-[#087F5B] text-[14px] font-semibold"
            >
              Update password
            </button>
          </form>
        </section>

        <!-- Privacy & Danger Zone -->
        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#17211D]">Account privacy</h2>
          <p class="text-[13px] text-[#75827C] leading-relaxed">
            Your street address and contact details are only shared with a provider after you accept their offer.
          </p>

          <div class="pt-2 space-y-2.5">
            <button
              type="button"
              (click)="logout()"
              class="w-full h-[48px] rounded-[12px] border border-[#E8EEEB] text-[#17211D] text-[14px] font-semibold"
            >
              Log out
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
            <h3 class="text-[18px] font-bold text-[#17211D]">Delete your Vokko account?</h3>
            <p class="text-[14px] text-[#75827C]">
              This will deactivate your customer profile and clear saved preferences.
            </p>
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="showDeleteConfirm.set(false)"
                class="flex-1 h-12 rounded-[12px] border border-[#E8EEEB] text-[14px] font-semibold"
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
  readonly showDeleteConfirm = signal(false);

  readonly passwordForm = new FormGroup({
    current: new FormControl('', [Validators.required]),
    next: new FormControl('', [Validators.required, Validators.minLength(6)]),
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

  updatePassword(): void {
    if (this.passwordForm.invalid) return;
    this.passwordForm.reset();
    this.passwordSaved.set(true);
  }

  logout(): void {
    this.store.logout();
    this.router.navigateByUrl('/login');
  }

  confirmDelete(): void {
    this.showDeleteConfirm.set(false);
    this.store.logout();
    this.router.navigateByUrl('/register');
  }
}
