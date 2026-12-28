import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

@Component({
  selector: 'app-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[92px] lg:pb-12">
      <app-desktop-topbar />

      <main class="max-w-3xl mx-auto px-5 lg:px-8 py-6 space-y-6">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Showing your last loaded profile details.</span>
          </div>
        }

        @if (store.profileStatus() === 'error') {
          <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2">
            <span>{{ store.profileError() || 'Could not refresh your profile right now.' }}</span>
            <button
              type="button"
              (click)="store.refreshProfile()"
              class="px-3 py-1.5 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        @if (store.profileStatus() === 'loading' && !store.profile().email) {
          <section class="bg-white border border-[#E6E6DF] rounded-[22px] p-5 flex items-center gap-4 animate-pulse">
            <div class="w-16 h-16 rounded-full bg-[#E6E6DF]"></div>
            <div class="space-y-2 flex-1">
              <div class="h-5 w-40 rounded bg-[#E6E6DF]"></div>
              <div class="h-3.5 w-52 rounded bg-[#F3F3EE]"></div>
            </div>
          </section>
        }

        <!-- Header Card with curved signature accent -->
        <section class="relative overflow-hidden bg-white border border-[#E6E6DF] rounded-[22px] p-5 shadow-[0_4px_16px_rgba(17,17,19,0.04)] space-y-3">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#FEF6D8]/80 blur-2xl"
          ></div>
          <div class="relative flex items-center justify-between gap-4">
            <div class="flex items-center gap-4 min-w-0">
              <div class="w-16 h-16 rounded-full bg-[#FEF6D8] border-[1.5px] border-[#F5B800]/35 ring-2 ring-[#FEF6D8] flex items-center justify-center text-[20px] font-extrabold text-[#8A5E00] shrink-0 overflow-hidden">
                @if (store.profile().photoUrl) {
                  <img
                    [src]="store.profile().photoUrl"
                    [alt]="store.profile().fullName"
                    referrerpolicy="no-referrer"
                    class="w-full h-full object-cover"
                  />
                } @else {
                  <span>{{ store.profile().initials }}</span>
                }
              </div>
              <div class="min-w-0">
                <h1 class="text-[20px] font-bold text-[#111113] truncate">
                  {{ store.profile().fullName || store.profile().displayName || 'Customer' }}
                </h1>
                @if (store.profile().displayName) {
                  <p class="text-[13px] font-semibold text-[#8A5E00] -mt-0.5">
                    &#64;{{ store.profile().displayName }}
                  </p>
                }
                <div class="h-[2px] w-16 rounded-full bg-gradient-to-r from-[#F5B800] to-[#FDE68A] my-1"></div>
                <p class="text-[13px] text-[#5E5E64] truncate">{{ store.profile().email }}</p>
              </div>
            </div>

            <a
              routerLink="/profile/edit"
              class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/60 text-[#8A5E00] text-[13px] font-semibold inline-flex items-center shrink-0 whitespace-nowrap transition-colors"
            >
              Edit profile
            </a>
          </div>
        </section>

        <!-- Personal Details Summary Card -->
        <section class="bg-white border border-[#E6E6DF] rounded-[22px] p-5 shadow-[0_2px_12px_rgba(17,17,19,0.03)] space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-[15px] font-bold text-[#111113] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">badge</mat-icon>
              <span>Personal Details</span>
            </h2>
            <a
              routerLink="/profile/edit"
              class="text-[12px] font-semibold text-[#8A5E00] hover:underline flex items-center gap-0.5"
            >
              <span>Edit</span>
              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">edit</mat-icon>
            </a>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <!-- Full Name / First & Last Name -->
            <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF]/80">
              <span class="block text-[11px] font-semibold text-[#7A7A80] uppercase tracking-wider mb-1">
                Full Name
              </span>
              <span class="font-bold text-[#111113] text-[14px] block truncate">
                {{ store.profile().fullName || (store.profile().firstName ? (store.profile().firstName + ' ' + (store.profile().lastName || '')) : 'Not set') }}
              </span>
            </div>

            <!-- Username / Display Name -->
            <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF]/80">
              <span class="block text-[11px] font-semibold text-[#7A7A80] uppercase tracking-wider mb-1">
                Username (Display Name)
              </span>
              <span class="font-bold text-[#111113] text-[14px] block truncate">
                {{ store.profile().displayName ? ('@' + store.profile().displayName) : 'Not set' }}
              </span>
            </div>

            <!-- Phone Number -->
            <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF]/80">
              <span class="block text-[11px] font-semibold text-[#7A7A80] uppercase tracking-wider mb-1">
                Phone Number
              </span>
              <span class="font-bold text-[14px] block truncate" [class]="store.profile().phone ? 'text-[#111113]' : 'text-[#919198]'">
                {{ store.profile().phone || 'No phone added' }}
              </span>
            </div>

            <!-- Email Address -->
            <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF]/80">
              <span class="block text-[11px] font-semibold text-[#7A7A80] uppercase tracking-wider mb-1">
                Email Address
              </span>
              <span class="font-bold text-[#111113] text-[14px] truncate block">
                {{ store.profile().email || 'Not set' }}
              </span>
            </div>
          </div>
        </section>

        <!-- Account -->
        <section class="bg-white border border-[#E6E6DF] rounded-[18px] divide-y divide-[#E6E6DF] overflow-hidden">
          <a routerLink="/profile/edit" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">person_outline</mat-icon>
              </span>
              Personal information
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/bookings" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FEF9E2] text-[#16834A] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">history</mat-icon>
              </span>
              Booking history
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/profile/addresses" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#EAF3FD] text-[#2877C7] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">location_on</mat-icon>
              </span>
              Saved addresses
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/payments/methods" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FFF5DF] text-[#C78316] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">credit_card</mat-icon>
              </span>
              Payment methods
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/profile/reviews" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#F3EEFF] text-[#6D48C5] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">star_outline</mat-icon>
              </span>
              My reviews
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/provider" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">storefront</mat-icon>
              </span>
              Provider receiving portal
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>
        </section>

        <!-- Support & Legal -->
        <section class="bg-white border border-[#E6E6DF] rounded-[18px] divide-y divide-[#E6E6DF] overflow-hidden">
          <a routerLink="/profile/support" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">support_agent</mat-icon>
              </span>
              Support
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/profile/support" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#E8F4F8] text-[#1D6F8A] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">help_outline</mat-icon>
              </span>
              Help center
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/profile/legal/terms" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#F3F3EE] text-[#5E5E64] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">description</mat-icon>
              </span>
              Terms and conditions
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/profile/legal/privacy" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#F3F3EE] text-[#5E5E64] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">shield</mat-icon>
              </span>
              Privacy policy
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>
        </section>

        <!-- Preferences & Auth -->
        <section class="bg-white border border-[#E6E6DF] rounded-[18px] divide-y divide-[#E6E6DF] overflow-hidden">
          <a routerLink="/profile/settings" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">notifications_none</mat-icon>
              </span>
              Notification preferences
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/profile/settings" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#F3F3EE] text-[#5E5E64] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">settings</mat-icon>
              </span>
              Settings
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <a routerLink="/splash" class="min-h-[58px] px-4 flex items-center justify-between hover:bg-[#FAFAF7] transition-colors">
            <span class="flex items-center gap-3 text-[15px] font-medium text-[#111113]">
              <span class="w-9 h-9 rounded-[11px] bg-[#FEF9E2] text-[#16834A] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">slideshow</mat-icon>
              </span>
              Welcome tour
            </span>
            <mat-icon class="text-[#919198]">chevron_right</mat-icon>
          </a>

          <button
            type="button"
            (click)="logout()"
            class="w-full min-h-[58px] px-4 flex items-center justify-between text-[#D64545] hover:bg-[#FDECEC]/50 transition-colors"
          >
            <span class="flex items-center gap-3 text-[15px] font-semibold">
              <span class="w-9 h-9 rounded-[11px] bg-[#FDECEC] text-[#D64545] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">logout</mat-icon>
              </span>
              Logout
            </span>
          </button>
        </section>
      </main>

      <app-bottom-nav />
    </div>
  `,
})
export class ProfilePage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  async logout(): Promise<void> {
    await this.store.logout();
    await this.router.navigateByUrl('/login');
  }
}
