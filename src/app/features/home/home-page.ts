import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {Booking, BookingMode, ServiceItem} from '../../core/models';
import {IMG_HERO} from '../../core/media-assets';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';
import {ProviderCard} from '../../shared/provider-card';
import {ServiceCard} from '../../shared/service-card';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar, ServiceCard, ProviderCard],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[88px] lg:pb-12">
      <app-desktop-topbar />

      <main class="max-w-6xl mx-auto px-4 sm:px-5 lg:px-8 pt-3.5 lg:pt-6 space-y-4 lg:space-y-5">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[14px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Showing saved information until connectivity returns.</span>
          </div>
        } @else if (store.sessionSyncStatus() === 'error') {
          <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2">
            <span>{{ store.sessionSyncError() || 'Could not refresh your account data.' }}</span>
            <button
              type="button"
              (click)="store.retrySyncCustomerData()"
              class="px-3 py-1.5 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        <!-- 1. Top Header Card with Curved Signature Line + Location + Search -->
        <section class="relative overflow-hidden bg-white border border-[#E6E6DF] rounded-[22px] p-4 shadow-[0_6px_22px_rgba(17,17,19,0.04)] space-y-2.5">
          <!-- Soft ambient mint decorative glow -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#FEF6D8]/80 blur-2xl"
          ></div>

          <div class="relative flex items-end w-full">
            <!-- Left: Greeting + Name + Straight Underline -->
            <div class="min-w-0 shrink flex flex-col">
              <span class="lg:hidden blimi-logo-plate w-[36px] h-[36px] inline-flex items-center justify-center rounded-[9px] border border-[#E6E6DF] mb-1.5 bg-[#111113] p-1">
                <img
                  src="/blimi.png"
                  alt="blimi"
                  referrerpolicy="no-referrer"
                  class="w-full h-full object-contain block"
                />
              </span>
              <p class="text-[12px] font-medium text-[#5E5E64] leading-tight">{{ greeting() }}</p>
              <h1 class="text-[20px] lg:text-[24px] font-bold text-[#111113] truncate leading-tight mt-0.5 pr-1">
                {{ store.profile().displayName || store.profile().fullName || store.profile().firstName || 'Customer' }}
              </h1>
              <!-- Straight line under customer name (aligned at y=2 inside 12px track) -->
              <div class="h-[12px] w-full relative">
                <div
                  class="absolute left-0 right-0 top-[1px] h-[2px] rounded-l-full bg-gradient-to-r from-[#FDE68A] via-[#F5B800] to-[#F5B800] dark:via-[#FACC15] dark:to-[#FACC15]"
                ></div>
              </div>
            </div>

            <!-- Middle: Curved drop -> Straight horizontal line -> Dark Mode Toggle + Bell above -->
            <div class="flex-1 min-w-[28px] flex flex-col justify-end">
              <div class="flex items-center justify-end gap-1.5 pr-1.5 pb-1">
                <button
                  type="button"
                  (click)="store.toggleDarkMode()"
                  [attr.aria-label]="store.darkMode() ? 'Switch to light mode' : 'Switch to dark mode'"
                  [attr.aria-pressed]="store.darkMode()"
                  [attr.title]="store.darkMode() ? 'Switch to light mode' : 'Switch to dark mode'"
                  class="w-8 h-8 rounded-full bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-center hover:border-[#F5B800] hover:bg-[#FEF6D8]/60 active:scale-90 transition-all shrink-0"
                  [class]="store.darkMode() ? 'text-[#FBBF24]' : 'text-[#111113]'"
                >
                  <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">
                    {{ store.darkMode() ? 'light_mode' : 'dark_mode' }}
                  </mat-icon>
                </button>

                <a
                  routerLink="/activity"
                  aria-label="Notifications"
                  class="relative w-10 h-10 rounded-full bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-center text-[#111113] hover:border-[#F5B800] hover:bg-[#FEF6D8]/60 transition-colors shrink-0"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">notifications_none</mat-icon>
                  @if (store.unreadNotificationCount() > 0) {
                    <span
                      class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5B800] text-black text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white"
                    >
                      {{ store.unreadNotificationCount() }}
                    </span>
                  }
                </a>
              </div>

              <!-- Curve + Straight Horizontal Line -->
              <div class="h-[12px] w-full flex items-start">
                <svg
                  viewBox="0 0 28 12"
                  fill="none"
                  aria-hidden="true"
                  class="w-[28px] h-[12px] shrink-0 -ml-[1px]"
                >
                  <path
                    d="M 0 2 C 10 2, 14 10, 28 10"
                    [attr.stroke]="store.darkMode() ? '#FACC15' : '#F5B800'"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                </svg>
                <div class="flex-1 h-[2px] mt-[9px] bg-[#F5B800] dark:bg-[#FACC15]"></div>
              </div>
            </div>

            <!-- Right: "TA" Profile Avatar + Curved-End Underline cradling "TA" -->
            <div class="shrink-0 flex flex-col items-center">
              <a
                routerLink="/profile"
                aria-label="Profile"
                class="relative w-10 h-10 mb-1 rounded-full bg-[#FEF6D8] border-[1.5px] border-[#F5B800]/35 ring-2 ring-[#FEF6D8] flex items-center justify-center text-[13px] font-extrabold text-[#8A5E00] overflow-visible hover:scale-105 transition-transform"
              >
                @if (store.profile().photoUrl) {
                  <img
                    [src]="store.profile().photoUrl"
                    [alt]="store.profile().fullName"
                    referrerpolicy="no-referrer"
                    class="w-full h-full object-cover rounded-full"
                  />
                } @else {
                  <span>{{ store.profile().initials }}</span>
                }
              </a>

              <!-- Underline directly beneath "TA" with subtle curved border end -->
              <svg
                viewBox="0 0 46 12"
                fill="none"
                aria-hidden="true"
                class="w-[46px] h-[12px] shrink-0"
              >
                <path
                  d="M 0 10 L 34 10 C 40 10, 43 8, 44 3.5"
                  [attr.stroke]="store.darkMode() ? '#FACC15' : '#F5B800'"
                  stroke-width="2"
                  stroke-linecap="round"
                />
                <circle cx="44" cy="3" r="2" [attr.fill]="store.darkMode() ? '#FACC15' : '#F5B800'" />
              </svg>
            </div>
          </div>

          <!-- Location & Quick Trust Row -->
          <div class="relative flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              (click)="openLocationSheet()"
              class="min-h-[36px] -ml-1 px-1.5 py-1 rounded-[12px] inline-flex items-center gap-1.5 text-left hover:bg-[#FEF6D8]/70 transition-colors max-w-full"
            >
              <span class="w-6 h-6 rounded-[8px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">location_on</mat-icon>
              </span>
              <span class="text-[13px] font-semibold text-[#111113] truncate">
                @if (store.activeAddress(); as addr) {
                  {{ addr.area }}, {{ addr.city }}
                } @else {
                  Set service location
                }
              </span>
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#5E5E64] shrink-0">
                keyboard_arrow_down
              </mat-icon>
            </button>

            <a
              routerLink="/bookings"
              class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 px-2.5 py-1 rounded-[10px] bg-[#FEF6D8]/70 hover:bg-[#FEF6D8] transition-colors shrink-0 whitespace-nowrap"
            >
              <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">verified</mat-icon>
              <span>Trusted pros</span>
            </a>
          </div>

          <!-- Search Bar -->
          <div class="relative">
            <a
              routerLink="/search"
              class="w-full h-[48px] px-3 rounded-[15px] bg-[#FAFAF7] border border-[#DDDCD4] hover:border-[#F5B800] hover:bg-white transition-all flex items-center justify-between gap-3"
            >
              <span class="flex items-center gap-2.5 min-w-0">
                <span class="w-8 h-8 rounded-[10px] bg-white border border-[#E6E6DF] text-[#8A5E00] flex items-center justify-center shrink-0">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">search</mat-icon>
                </span>
                <span class="text-[14px] text-[#5E5E64] truncate">Search services or providers</span>
              </span>
              <span class="w-8 h-8 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">tune</mat-icon>
              </span>
            </a>
          </div>
        </section>

        <!-- Live open request offer prompt (with cute stacked provider initials) -->
        @if (activeOfferSummary(); as summary) {
          <a
            [routerLink]="['/requests', summary.requestId, 'offers']"
            class="block bg-gradient-to-r from-[#FEF6D8] via-[#FEF6D8] to-[#FFFDF2] border border-[#FDE68A] rounded-[18px] px-4 py-3.5 hover:border-[#F5B800] shadow-[0_3px_12px_rgba(245,184,0,0.06)] transition-all"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="flex -space-x-2 shrink-0">
                  @for (ini of summary.initials; track $index) {
                    <span
                      class="w-8 h-8 rounded-full text-[11px] font-extrabold flex items-center justify-center"
                      [class]="
                        $index === 0
                          ? 'bg-white border border-[#FDE68A] text-[#8A5E00]'
                          : 'bg-[#F5B800] border-2 border-white text-black'
                      "
                    >
                      {{ ini }}
                    </span>
                  }
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#8A5E00] shrink-0">local_offer</mat-icon>
                    <p class="text-[14px] font-bold text-[#6E4900] leading-snug truncate">
                      {{ summary.offerCount }} {{ summary.offerCount === 1 ? 'offer' : 'offers' }} ready to compare
                    </p>
                  </div>
                  <p class="text-[12px] text-[#111113] mt-0.5 truncate">
                    {{ summary.serviceName }} · Your budget {{ store.formatNgn(summary.budget) }}
                  </p>
                </div>
              </div>
              <span
                class="min-h-[36px] px-3.5 rounded-[11px] bg-[#F5B800] text-black text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap shadow-[0_2px_8px_rgba(245,184,0,0.25)]"
              >
                <span>Compare</span>
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
              </span>
            </div>
          </a>
        }

        <!-- 3. Hero / Promotional Banner -->
        <section>
          <div class="relative rounded-[22px] overflow-hidden border border-[#E6E6DF] h-[160px] lg:h-[224px] shadow-[0_6px_20px_rgba(17,17,19,0.06)]">
            <img
              [src]="heroImage"
              alt="Trusted home care specialist in a modern sunlit living room"
              referrerpolicy="no-referrer"
              class="w-full h-full object-cover"
            />
            <div
              class="absolute inset-0 bg-gradient-to-r from-[#111113]/90 via-[#111113]/62 to-[#111113]/20 flex flex-col justify-center px-4 py-3.5 lg:p-8"
            >
              <p class="text-[11px] font-semibold text-[#FDE68A] tracking-wide mb-1">
                Verified pros · Name your budget
              </p>
              <h2 class="text-[20px] lg:text-[28px] font-bold text-white leading-tight max-w-md text-balance">
                Your space deserves the best care.
              </h2>
              <p class="text-[12px] lg:text-[14px] text-white/85 mt-1 max-w-sm">
                Compare offers from vetted specialists near you.
              </p>
              <div class="mt-3">
                <a
                  routerLink="/categories"
                  class="min-h-[38px] px-4 rounded-[11px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shadow-[0_4px_12px_rgba(245,184,0,0.35)]"
                >
                  <span>Explore services</span>
                  <mat-icon class="!text-[16px] !w-4 !h-4">arrow_forward</mat-icon>
                </a>
              </div>
            </div>
          </div>
        </section>

        <!-- 4. Active Booking & Recent Bookings -->
        @if (store.primaryActiveBooking(); as activeBk) {
          <section class="space-y-2.5">
            <div class="flex items-center justify-between">
              <h2 class="text-[18px] lg:text-[20px] font-bold text-[#111113]">Active booking</h2>
              <a
                routerLink="/bookings"
                class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
              >
                View all
              </a>
            </div>
            <div class="bg-gradient-to-r from-[#FEF6D8] via-[#FEF6D8] to-[#FFFDF2] border border-[#FDE68A] rounded-[18px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[12px] font-semibold text-[#6E4900] tabular-nums">
                  {{ activeBk.reference }} · {{ bookingStatusLabel(activeBk.status) }}
                </p>
                <p class="text-[16px] font-bold text-[#111113] truncate mt-0.5">{{ activeBk.serviceName }}</p>
                <p class="text-[12px] text-[#5E5E64] truncate mt-0.5">
                  {{ activeBk.scheduledDate }}@if (activeBk.scheduledSlot) { · {{ activeBk.scheduledSlot }}}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <a
                  [routerLink]="['/bookings', activeBk.id]"
                  class="min-h-[40px] px-3.5 rounded-[11px] bg-white border border-[#E4DFC8] text-[#111113] text-[13px] font-semibold inline-flex items-center gap-1"
                >
                  Details
                </a>
                @if (activeBk.pickupDeliveryIncluded && activeBk.status !== 'cancelled') {
                  <a
                    [routerLink]="['/bookings', activeBk.id, 'track']"
                    class="min-h-[40px] px-3.5 rounded-[11px] bg-[#F5B800] text-black text-[13px] font-semibold inline-flex items-center gap-1"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">two_wheeler</mat-icon>
                    <span>Track</span>
                  </a>
                }
              </div>
            </div>
          </section>
        }

        <!-- 4b. Backend-Driven Main Service Categories (no hardcoded production categories) -->
        <section class="space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <h2 class="text-[19px] lg:text-[21px] font-bold text-[#111113]">Our main services</h2>
              <span class="w-5 h-1 rounded-full bg-[#FDE68A] inline-block" aria-hidden="true"></span>
            </div>
            <a
              routerLink="/categories"
              class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
            >
              See all
            </a>
          </div>

          @if (store.catalogueStatus() === 'loading' && store.categories().length === 0) {
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              @for (item of [1, 2, 3, 4]; track item) {
                <div class="h-24 rounded-[18px] bg-white border border-[#E6E6DF] animate-pulse"></div>
              }
            </div>
          } @else if (store.catalogueStatus() === 'error' && store.categories().length === 0) {
            <div class="bg-white border border-[#F5B7B7] rounded-[18px] p-5 flex items-center justify-between gap-3">
              <p class="text-[13px] text-[#D64545]">
                {{ store.catalogueError() || 'Could not load service categories right now.' }}
              </p>
              <button
                type="button"
                (click)="store.ensureCatalogueLoaded(true)"
                class="min-h-[38px] px-3.5 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-semibold shrink-0"
              >
                Retry
              </button>
            </div>
          } @else if (primaryCategories().length > 0) {
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              @for (cat of primaryCategories(); track cat.id) {
                <a
                  [routerLink]="['/categories', cat.id]"
                  class="group bg-white border border-[#E6E6DF] hover:border-[#F5B800] rounded-[18px] p-4 flex items-center sm:flex-col sm:items-start gap-3 shadow-[0_2px_10px_rgba(17,17,19,0.03)] hover:shadow-[0_6px_18px_rgba(245,184,0,0.08)] transition-all"
                >
                  <span class="w-12 h-12 rounded-[14px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0 group-hover:bg-[#F5B800] group-hover:text-black transition-colors">
                    <mat-icon class="!text-[24px] !w-6 !h-6">{{ cat.icon }}</mat-icon>
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="text-[15px] font-bold text-[#111113] truncate">{{ cat.name }}</p>
                    <p class="text-[12px] text-[#5E5E64] mt-0.5 line-clamp-2">{{ cat.shortDescription }}</p>
                  </div>
                  <mat-icon class="sm:hidden !text-[20px] !w-5 !h-5 text-[#5E5E64] shrink-0">chevron_right</mat-icon>
                </a>
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center space-y-2">
              <p class="text-[14px] font-semibold text-[#111113]">No service categories available yet</p>
              <p class="text-[12px] text-[#5E5E64]">Categories will appear here as soon as the catalogue loads.</p>
            </div>
          }
        </section>

        @if (store.bookingsStatus() === 'error' && store.bookings().length === 0) {
          <section class="bg-white border border-[#F5B7B7] rounded-[18px] p-4 flex items-center justify-between gap-3">
            <p class="text-[13px] text-[#D64545]">
              {{ store.bookingsError() || 'Could not load recent bookings.' }}
            </p>
            <button
              type="button"
              (click)="store.refreshBookings()"
              class="min-h-[38px] px-3.5 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </section>
        } @else if (store.recentBookings().length > 0) {
          <section class="space-y-2.5">
            <div class="flex items-center justify-between">
              <h2 class="text-[18px] lg:text-[20px] font-bold text-[#111113]">Recent bookings</h2>
              <a
                routerLink="/bookings"
                class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
              >
                See all
              </a>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              @for (bk of store.recentBookings(); track bk.id) {
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="bg-white border border-[#E6E6DF] hover:border-[#F5B800] rounded-[16px] p-3.5 flex items-center justify-between gap-3 transition-colors"
                >
                  <div class="min-w-0">
                    <p class="text-[12px] text-[#5E5E64] tabular-nums">
                      {{ bk.reference }} · {{ bookingStatusLabel(bk.status) }}
                    </p>
                    <p class="text-[14px] font-bold text-[#111113] truncate mt-0.5">{{ bk.serviceName }}</p>
                    <p class="text-[12px] text-[#5E5E64] truncate">{{ bk.scheduledDate }}</p>
                  </div>
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#919198] shrink-0">chevron_right</mat-icon>
                </a>
              }
            </div>
          </section>
        }

        <!-- 4b. Service Categories (Row 1 always shown; Row 2 auto-collapses after 5s & on scroll up) -->
        <section class="space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <h2 class="text-[19px] lg:text-[21px] font-bold text-[#111113]">Explore categories</h2>
              <span class="w-5 h-1 rounded-full bg-[#FDE68A] inline-block" aria-hidden="true"></span>
            </div>
            <a
              routerLink="/categories"
              class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
            >
              See all
            </a>
          </div>

          @if (store.categories().length > 0) {
            <div>
              <!-- Primary Row -->
              <div class="grid grid-cols-4 gap-2.5 lg:gap-3">
                @for (cat of primaryCategories(); track cat.id) {
                  <a
                    [routerLink]="['/categories', cat.id]"
                    class="group bg-white border border-[#E6E6DF] hover:border-[#F5B800] hover:-translate-y-0.5 rounded-[16px] p-2.5 lg:p-3 flex flex-col items-center text-center gap-1.5 shadow-[0_2px_10px_rgba(17,17,19,0.03)] hover:shadow-[0_6px_18px_rgba(245,184,0,0.08)] transition-all"
                  >
                    <div
                      class="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                      [class]="categoryTintClass(cat.id)"
                    >
                      <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">{{ cat.icon }}</mat-icon>
                    </div>
                    <span class="text-[11px] lg:text-[12px] font-semibold text-[#111113] leading-tight line-clamp-2">
                      {{ cat.name }}
                    </span>
                  </a>
                }
              </div>

              @if (secondaryCategories().length > 0) {
                <!-- Collapsible Secondary Row -->
                <div
                  class="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out"
                  [class]="
                    showMoreCategories()
                      ? 'grid-rows-[1fr] opacity-100 mt-2.5'
                      : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
                  "
                >
                  <div class="overflow-hidden">
                    <div class="grid grid-cols-4 gap-2.5 lg:gap-3">
                      @for (cat of secondaryCategories(); track cat.id) {
                        <a
                          [routerLink]="['/categories', cat.id]"
                          [attr.tabindex]="showMoreCategories() ? 0 : -1"
                          class="group bg-white border border-[#E6E6DF] hover:border-[#F5B800] hover:-translate-y-0.5 rounded-[16px] p-2.5 lg:p-3 flex flex-col items-center text-center gap-1.5 shadow-[0_2px_10px_rgba(17,17,19,0.03)] hover:shadow-[0_6px_18px_rgba(245,184,0,0.08)] transition-all"
                        >
                          <div
                            class="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                            [class]="categoryTintClass(cat.id)"
                          >
                            <mat-icon class="!text-[21px] !w-[21px] !h-[21px]">{{ cat.icon }}</mat-icon>
                          </div>
                          <span class="text-[11px] lg:text-[12px] font-semibold text-[#111113] leading-tight line-clamp-2">
                            {{ cat.name }}
                          </span>
                        </a>
                      }
                    </div>
                  </div>
                </div>

                @if (hasAutoCollapsedOnce() || !showMoreCategories()) {
                  <div class="mt-2.5 flex justify-center">
                    <button
                      type="button"
                      (click)="toggleMoreCategories()"
                      class="min-h-[40px] px-4 rounded-[12px] bg-white border border-[#E4DFC8] hover:border-[#F5B800] text-[13px] font-semibold text-[#8A5E00] inline-flex items-center gap-1.5 shadow-[0_2px_8px_rgba(17,17,19,0.03)] transition-all"
                    >
                      <span>{{ showMoreCategories() ? 'Show less services' : 'Show more services' }}</span>
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                        {{ showMoreCategories() ? 'keyboard_arrow_up' : 'keyboard_arrow_down' }}
                      </mat-icon>
                    </button>
                  </div>
                }
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-4 flex items-center justify-between gap-3">
              <p class="text-[13px] text-[#5E5E64]">
                Service categories are loading from your blimi catalog.
              </p>
              <a
                routerLink="/book"
                class="min-h-[40px] px-3.5 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-semibold inline-flex items-center shrink-0"
              >
                Request service
              </a>
            </div>
          }
        </section>

        <!-- 5. Popular Services (pushes up smoothly when secondary categories collapse) -->
        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-[19px] lg:text-[21px] font-bold text-[#111113]">Popular services</h2>
            <button
              type="button"
              (click)="openSmartPopup()"
              class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
            >
              Start request
            </button>
          </div>

          @if (popularServices().length > 0) {
            <div class="-mx-4 px-4 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0 flex lg:grid lg:grid-cols-3 gap-3.5 overflow-x-auto no-scrollbar pb-1">
              @for (service of popularServices(); track service.id) {
                <div class="w-[244px] shrink-0 lg:w-auto">
                  <app-service-card [service]="service" (book)="bookService($event)" />
                </div>
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-4 flex items-center justify-between gap-3">
              <p class="text-[13px] text-[#5E5E64]">
                Browse categories or describe what you need to start a request.
              </p>
              <button
                type="button"
                (click)="openSmartPopup()"
                class="min-h-[40px] px-3.5 rounded-[11px] bg-[#F5B800] text-black text-[12px] font-semibold shrink-0"
              >
                Describe request
              </button>
            </div>
          }
        </section>

        <!-- 6. Top Rated Professionals -->
        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-[19px] lg:text-[21px] font-bold text-[#111113]">Top rated professionals</h2>
            <a
              routerLink="/providers"
              class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
            >
              View all
            </a>
          </div>

          @if (featuredProviders().length > 0) {
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              @for (provider of featuredProviders(); track provider.id) {
                <app-provider-card
                  [provider]="provider"
                  (selectProvider)="openProvider($event)"
                />
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-4">
              <p class="text-[13px] text-[#5E5E64]">
                Verified professionals appear here once you submit or view a service request.
              </p>
            </div>
          }
        </section>

        <!-- 7. Nearby Providers -->
        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-[19px] lg:text-[21px] font-bold text-[#111113]">Near you</h2>
              <p class="text-[13px] text-[#5E5E64]">
                @if (store.activeAddress(); as addr) {
                  Serving {{ addr.area }}
                } @else {
                  Set your address to see nearby professionals
                }
              </p>
            </div>
            <a
              routerLink="/providers"
              class="min-h-[36px] px-1.5 inline-flex items-center text-[13px] font-semibold text-[#8A5E00] hover:underline whitespace-nowrap"
            >
              See more
            </a>
          </div>

          @if (store.nearbyProviders().length > 0) {
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              @for (provider of store.nearbyProviders().slice(0, 3); track provider.id) {
                <app-provider-card
                  [provider]="provider"
                  [activeArea]="store.activeAddress()?.area ?? ''"
                  (selectProvider)="openProvider($event)"
                />
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 flex items-center justify-between gap-4">
              <p class="text-[14px] text-[#5E5E64]">
                Submit a request {{ store.activeAddress()?.area ? 'in ' + store.activeAddress()!.area : '' }} to receive offers from available professionals.
              </p>
              <button
                type="button"
                (click)="startCustomBooking()"
                class="min-h-[44px] px-4 rounded-[12px] bg-[#F5B800] text-black text-[13px] font-semibold shrink-0"
              >
                Request service
              </button>
            </div>
          }
        </section>

        <!-- 8. Recently Booked -->
        @if (store.completedBookingsForRebook().length > 0) {
          <section class="space-y-3">
            <h2 class="text-[19px] lg:text-[21px] font-bold text-[#111113]">Book again</h2>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              @for (bk of store.completedBookingsForRebook(); track bk.id) {
                <div
                  class="bg-white border border-[#E6E6DF] hover:border-[#FDE68A] rounded-[18px] p-4 flex items-center justify-between gap-3 shadow-[0_2px_10px_rgba(17,17,19,0.03)] transition-all"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <div class="w-11 h-11 rounded-[13px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                      <mat-icon class="!text-[20px] !w-5 !h-5">replay</mat-icon>
                    </div>
                    <div class="min-w-0">
                      <p class="text-[15px] font-semibold text-[#111113] truncate">
                        {{ bk.serviceName }}
                      </p>
                      <p class="text-[13px] text-[#5E5E64] truncate mt-0.5 tabular-nums">
                        {{ store.getProvider(bk.providerId)?.name }} · {{ store.formatNgn(store.getBookingTotal(bk)) }}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    (click)="rebook(bk)"
                    class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Book again
                  </button>
                </div>
              }
            </div>
          </section>
        }

        <!-- 9. Subscription / Special Offers -->
        <section class="relative overflow-hidden bg-gradient-to-br from-white via-white to-[#FEF6D8]/85 border border-[#E4DFC8] rounded-[20px] p-4 lg:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-[0_4px_14px_rgba(17,17,19,0.03)]">
          <div class="flex items-start gap-3.5">
            <div class="w-11 h-11 rounded-[14px] bg-[#FEF6D8] border border-[#FDE68A] text-[#8A5E00] flex items-center justify-center shrink-0 mt-0.5">
              <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">event_repeat</mat-icon>
            </div>
            <div class="space-y-1">
              <p class="text-[12px] font-semibold text-[#8A5E00]">Recurring care package</p>
              <h3 class="text-[16px] lg:text-[17px] font-semibold text-[#111113]">
                Bi-weekly home care with consistent teams
              </h3>
              <p class="text-[13px] lg:text-[14px] text-[#5E5E64]">
                Set a recurring schedule once and receive priority matching from verified professionals.
              </p>
            </div>
          </div>
          <button
            type="button"
            (click)="bookRecurring()"
            class="min-h-[46px] px-5 rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold transition-all whitespace-nowrap shrink-0 shadow-[0_3px_10px_rgba(245,184,0,0.24)]"
          >
            Set recurring plan
          </button>
        </section>
      </main>

      <!-- Location Switcher Bottom Sheet -->
      @if (showLocationSheet()) {
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose service location"
          class="fixed inset-0 z-50 flex items-end lg:items-center justify-center"
        >
          <button
            type="button"
            (click)="showLocationSheet.set(false)"
            aria-label="Close location sheet"
            class="fixed inset-0 bg-black/45 backdrop-blur-[2px] cursor-default"
          ></button>
          <div
            class="relative z-10 w-full max-w-lg bg-white rounded-t-[24px] lg:rounded-[24px] p-5 pb-8 shadow-[0_-4px_32px_rgba(17,17,19,0.14)] space-y-4"
          >
            <div class="w-9 h-1 bg-[#E6E6DF] rounded-full mx-auto lg:hidden"></div>
            <div class="flex items-center justify-between">
              <h2 class="text-[18px] font-bold text-[#111113]">Choose service location</h2>
              <button
                type="button"
                (click)="showLocationSheet.set(false)"
                aria-label="Close"
                class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5E5E64]"
              >
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <div class="space-y-2.5">
              @for (addr of store.addresses(); track addr.id) {
                <button
                  type="button"
                  (click)="chooseAddress(addr.id)"
                  class="w-full text-left p-3.5 rounded-[14px] border flex items-start gap-3 transition-colors"
                  [class]="
                    addr.id === store.activeAddress()?.id
                      ? 'bg-[#FEF6D8] border-[1.5px] border-[#F5B800]'
                      : 'bg-white border-[#E6E6DF]'
                  "
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] mt-0.5">location_on</mat-icon>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-semibold text-[#111113]">
                      {{ addr.label }} · {{ addr.area }}
                    </p>
                    <p class="text-[13px] text-[#5E5E64] truncate">{{ addr.street }}</p>
                  </div>
                </button>
              } @empty {
                <p class="text-[13px] text-[#5E5E64] bg-[#FAFAF7] border border-[#E6E6DF] rounded-[14px] p-4">
                  No saved addresses yet. Add your location below to get started.
                </p>
              }
            </div>

            <button
              type="button"
              (click)="goToLocationSetup()"
              class="w-full h-[52px] rounded-[14px] border border-[#E4DFC8] text-[#8A5E00] text-[15px] font-semibold flex items-center justify-center gap-2"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">add_location_alt</mat-icon>
              <span>Add or search another address</span>
            </button>
          </div>
        </div>
      }

      <!-- Smart Booking Popup -->
      @if (showSmartPopup() && !showLocationSheet()) {
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Need a service today"
          class="fixed inset-0 z-50 flex items-end lg:items-center justify-center"
        >
          <button
            type="button"
            (click)="dismissSmartPopup()"
            aria-label="Dismiss service prompt"
            class="fixed inset-0 bg-black/40 backdrop-blur-[2px] cursor-default"
          ></button>
          <div
            class="relative z-10 w-full max-w-md bg-white rounded-t-[24px] lg:rounded-[24px] p-5 pb-6 max-h-[88vh] overflow-y-auto no-scrollbar shadow-[0_-4px_32px_rgba(17,17,19,0.14)] space-y-4"
          >
            <div class="w-9 h-1 bg-[#E6E6DF] rounded-full mx-auto lg:hidden"></div>
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-[20px] font-bold text-[#111113]">Need a service today?</h2>
                <p class="text-[13px] text-[#5E5E64] mt-1">
                  Describe what you want and choose Book or Instant Service.
                </p>
              </div>
              <button
                type="button"
                (click)="dismissSmartPopup()"
                aria-label="Dismiss"
                class="-mr-2 -mt-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5E5E64] hover:text-[#111113]"
              >
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <!-- Quick Prompt Chips -->
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              @for (chip of popupPromptChips; track chip) {
                <button
                  type="button"
                  (click)="applyPromptChip(chip)"
                  class="min-h-[38px] px-3 rounded-[11px] border text-[12px] font-semibold whitespace-nowrap shrink-0 transition-all active:scale-[0.98]"
                  [class]="
                    popupDescription().trim() === chip
                      ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                      : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113] hover:border-[#FDE68A]'
                  "
                >
                  {{ chip }}
                </button>
              }
            </div>

            <!-- Service Description Box -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label
                  for="smart-popup-description"
                  class="text-[13px] font-semibold text-[#111113]"
                >
                  Describe your service
                </label>
                @if (popupDescription().trim().length > 0) {
                  <button
                    type="button"
                    (click)="clearPopupDescription()"
                    class="text-[12px] font-semibold text-[#5E5E64] hover:text-[#8A5E00]"
                  >
                    Clear
                  </button>
                }
              </div>
              <textarea
                id="smart-popup-description"
                rows="3"
                [value]="popupDescription()"
                (input)="onPopupDescription($event)"
                placeholder="e.g. Deep clean my 2-bedroom apartment kitchen and bathrooms, or wash and iron 25 clothes..."
                class="w-full p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#DDDCD4] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113] placeholder:text-[#919198] leading-relaxed"
              ></textarea>

              <!-- Auto-matched Category & Service Preview -->
              <div class="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF]">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0"
                    [class]="categoryTintClass(matchedServicePreview().categoryId)"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">
                      {{ matchedCategoryIcon() }}
                    </mat-icon>
                  </span>
                  <div class="min-w-0">
                    <p class="text-[11px] font-medium text-[#5E5E64]">
                      {{ matchedServicePreview().matched ? 'Auto-matched service' : 'Suggested service' }}
                    </p>
                    <p class="text-[13px] font-semibold text-[#111113] truncate">
                      {{ matchedServicePreview().serviceName }} · {{ matchedServicePreview().categoryName }}
                    </p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00] shrink-0">
                  auto_awesome
                </mat-icon>
              </div>
            </div>

            <!-- Booking Mode Selection: Book or Instant Service -->
            <div class="space-y-2">
              <p class="text-[13px] font-semibold text-[#111113]">Choose how you want to book</p>
              <div
                role="radiogroup"
                aria-label="Booking type"
                class="grid grid-cols-2 gap-2.5"
              >
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="popupMode() === 'book'"
                  (click)="popupMode.set('book')"
                  class="min-h-[68px] p-3 rounded-[14px] border text-left flex flex-col justify-between gap-1.5 transition-all active:scale-[0.98]"
                  [class]="
                    popupMode() === 'book'
                      ? 'bg-[#FEF6D8]/75 border-[1.5px] border-[#F5B800]'
                      : 'bg-white border-[#E6E6DF] hover:border-[#FDE68A]'
                  "
                >
                  <div class="flex items-center justify-between gap-2 w-full">
                    <span class="w-7 h-7 rounded-[9px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                      <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">calendar_today</mat-icon>
                    </span>
                    <mat-icon
                      class="!text-[18px] !w-[18px] !h-[18px]"
                      [class]="popupMode() === 'book' ? 'text-[#8A5E00]' : 'text-[#E4DFC8]'"
                    >
                      {{ popupMode() === 'book' ? 'radio_button_checked' : 'radio_button_unchecked' }}
                    </mat-icon>
                  </div>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113] leading-tight">Book</p>
                    <p class="text-[11px] text-[#5E5E64] mt-0.5 leading-tight">
                      Pick a date & time slot
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="popupMode() === 'instant'"
                  (click)="popupMode.set('instant')"
                  class="min-h-[68px] p-3 rounded-[14px] border text-left flex flex-col justify-between gap-1.5 transition-all active:scale-[0.98]"
                  [class]="
                    popupMode() === 'instant'
                      ? 'bg-[#FFF5DF]/80 border-[1.5px] border-[#C78316]'
                      : 'bg-white border-[#E6E6DF] hover:border-[#E8D4A8]'
                  "
                >
                  <div class="flex items-center justify-between gap-2 w-full">
                    <span class="w-7 h-7 rounded-[9px] bg-[#FFF5DF] text-[#C78316] flex items-center justify-center shrink-0">
                      <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">bolt</mat-icon>
                    </span>
                    <mat-icon
                      class="!text-[18px] !w-[18px] !h-[18px]"
                      [class]="popupMode() === 'instant' ? 'text-[#C78316]' : 'text-[#E4DFC8]'"
                    >
                      {{ popupMode() === 'instant' ? 'radio_button_checked' : 'radio_button_unchecked' }}
                    </mat-icon>
                  </div>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113] leading-tight">Instant Service</p>
                    <p class="text-[11px] text-[#5E5E64] mt-0.5 leading-tight">
                      Priority dispatch tag
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div class="flex flex-col gap-2 pt-1">
              <button
                type="button"
                (click)="acceptSmartPopup()"
                class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                @if (popupMode() === 'instant') {
                  <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">bolt</mat-icon>
                  <span>Continue with Instant Service</span>
                } @else {
                  <span>Continue to Book</span>
                }
              </button>
              <button
                type="button"
                (click)="dismissSmartPopup()"
                class="w-full min-h-[42px] text-[14px] font-semibold text-[#5E5E64] hover:text-[#111113]"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      }

      <app-bottom-nav />
    </div>
  `,
})
export class HomePage implements OnInit, OnDestroy {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly heroImage = IMG_HERO;
  readonly greeting = signal(this.store.getGreeting());
  readonly showLocationSheet = signal(false);
  readonly showSmartPopup = signal(false);
  readonly popupDescription = signal('');
  readonly popupMode = signal<BookingMode>('book');

  readonly popupPromptChips: string[] = [
    'Deep clean 2-bed apartment',
    'Wash, fold & iron laundry',
    'Dry clean suits & dresses',
    'Steam clean 3-seater sofa',
  ];

  readonly matchedServicePreview = computed(() =>
    this.store.matchServiceFromDescription(this.popupDescription()),
  );

  readonly matchedCategoryIcon = computed(() => {
    const catId = this.matchedServicePreview().categoryId;
    return this.store.getCategory(catId)?.icon ?? 'cleaning_services';
  });

  // Explore services collapse/expand state
  readonly showMoreCategories = signal(true);
  readonly hasAutoCollapsedOnce = signal(false);

  private collapseTimer: ReturnType<typeof setTimeout> | null = null;
  private popupTimer: ReturnType<typeof setTimeout> | null = null;
  private lastScrollY = 0;
  private lastTouchY: number | null = null;
  private lastManualToggleAt = 0;
  private scrollHandler: (() => void) | null = null;
  private wheelHandler: ((e: WheelEvent) => void) | null = null;
  private touchStartHandler: ((e: TouchEvent) => void) | null = null;
  private touchMoveHandler: ((e: TouchEvent) => void) | null = null;

  readonly primaryCategories = computed(() => this.store.categories().slice(0, 4));
  readonly secondaryCategories = computed(() => this.store.categories().slice(4, 8));

  readonly popularServices = computed(() =>
    this.store.services().filter((s) => s.popular),
  );

  readonly featuredProviders = computed(() =>
    [...this.store.providers()]
      .filter((p) => p.verified)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 3),
  );

  readonly activeOfferSummary = computed(() => {
    const open = this.store.openRequests();
    if (!open.length) return null;
    const req = open[0];
    const offers = this.store.getOffersForRequest(req.id);
    if (!offers.length) return null;
    const initials = offers.slice(0, 2).map((o) => {
      const prov = this.store.getProvider(o.providerId);
      return prov?.initials || 'PR';
    });
    return {
      requestId: req.id,
      serviceName: req.serviceName,
      budget: req.budgetAmount,
      offerCount: offers.length,
      initials,
    };
  });

  ngOnInit(): void {
    if (typeof window === 'undefined') return;

    this.lastScrollY = window.scrollY;

    // 5 seconds after entering Home, hide Carpet -> Property Care row and show "Show more services"
    this.collapseTimer = setTimeout(() => {
      this.showMoreCategories.set(false);
      this.hasAutoCollapsedOnce.set(true);
    }, 5000);

    // Smart Booking Popup waits until after category transition settles
    if (!this.store.smartPopupDismissedInSession()) {
      this.popupTimer = setTimeout(() => {
        if (!this.store.smartPopupDismissedInSession() && !this.showLocationSheet()) {
          this.showSmartPopup.set(true);
        }
      }, 12000);
    }

    const collapseOnScrollUp = () => {
      if (this.showMoreCategories() && Date.now() - this.lastManualToggleAt > 350) {
        this.showMoreCategories.set(false);
        this.hasAutoCollapsedOnce.set(true);
      }
    };

    this.scrollHandler = () => {
      const currentY = window.scrollY;
      const isScrollingUp = currentY < this.lastScrollY - 6;
      this.lastScrollY = currentY;
      if (isScrollingUp) {
        collapseOnScrollUp();
      }
    };

    this.wheelHandler = (event: WheelEvent) => {
      if (event.deltaY < -8) {
        collapseOnScrollUp();
      }
    };

    this.touchStartHandler = (event: TouchEvent) => {
      this.lastTouchY = event.touches[0]?.clientY ?? null;
    };

    this.touchMoveHandler = (event: TouchEvent) => {
      const currentTouchY = event.touches[0]?.clientY;
      if (typeof currentTouchY === 'number' && this.lastTouchY !== null) {
        // Finger moving down (> +16px) scrolls the viewport up
        if (currentTouchY - this.lastTouchY > 16) {
          collapseOnScrollUp();
        }
      }
    };

    window.addEventListener('scroll', this.scrollHandler, {passive: true});
    window.addEventListener('wheel', this.wheelHandler, {passive: true});
    window.addEventListener('touchstart', this.touchStartHandler, {passive: true});
    window.addEventListener('touchmove', this.touchMoveHandler, {passive: true});
  }

  ngOnDestroy(): void {
    if (this.collapseTimer) clearTimeout(this.collapseTimer);
    if (this.popupTimer) clearTimeout(this.popupTimer);
    if (typeof window !== 'undefined') {
      if (this.scrollHandler) window.removeEventListener('scroll', this.scrollHandler);
      if (this.wheelHandler) window.removeEventListener('wheel', this.wheelHandler);
      if (this.touchStartHandler) window.removeEventListener('touchstart', this.touchStartHandler);
      if (this.touchMoveHandler) window.removeEventListener('touchmove', this.touchMoveHandler);
    }
  }

  toggleMoreCategories(): void {
    this.lastManualToggleAt = Date.now();
    this.hasAutoCollapsedOnce.set(true);
    this.showMoreCategories.update((v) => !v);
  }

  bookingStatusLabel(status: Booking['status']): string {
    switch (status) {
      case 'upcoming':
        return 'Upcoming';
      case 'active':
        return 'In progress';
      case 'awaiting_confirmation':
        return 'Needs confirmation';
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
    }
  }

  categoryTintClass(categoryId: string): string {
    switch (categoryId) {
      case 'home-cleaning':
        return 'bg-[#FEF6D8] text-[#8A5E00]';
      case 'laundry':
        return 'bg-[#EAF3FD] text-[#2877C7]';
      case 'dry-cleaning':
        return 'bg-[#FFF5DF] text-[#C78316]';
      case 'sofa-cleaning':
        return 'bg-[#F3EEFF] text-[#6D48C5]';
      case 'carpet-cleaning':
        return 'bg-[#FEF9E2] text-[#16834A]';
      case 'mattress-cleaning':
        return 'bg-[#FDECEC] text-[#D64545]';
      case 'office-cleaning':
        return 'bg-[#E8F4F8] text-[#1D6F8A]';
      default:
        return 'bg-[#FEF6D8] text-[#8A5E00]';
    }
  }

  openLocationSheet(): void {
    this.showLocationSheet.set(true);
  }

  chooseAddress(id: string): void {
    this.store.setActiveAddress(id);
    this.showLocationSheet.set(false);
  }

  goToLocationSetup(): void {
    this.showLocationSheet.set(false);
    this.router.navigateByUrl('/location-setup');
  }

  bookService(service: ServiceItem): void {
    this.store.initBookingDraft({
      categoryId: service.categoryId,
      serviceId: service.id,
    });
    this.router.navigateByUrl('/book');
  }

  startCustomBooking(): void {
    this.store.initBookingDraft();
    this.router.navigateByUrl('/book');
  }

  bookRecurring(): void {
    this.store.initBookingDraft({
      recurring: true,
    });
    this.router.navigateByUrl('/book');
  }

  rebook(bk: Booking): void {
    this.store.initBookingDraft({
      categoryId: bk.categoryId,
      serviceId: bk.serviceId,
      providerId: bk.providerId,
    });
    this.router.navigateByUrl('/book');
  }

  openProvider(providerId: string): void {
    this.router.navigate(['/providers', providerId]);
  }

  openSmartPopup(): void {
    this.showSmartPopup.set(true);
  }

  onPopupDescription(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    this.popupDescription.set(el.value);
  }

  applyPromptChip(chip: string): void {
    this.popupDescription.set(chip);
  }

  clearPopupDescription(): void {
    this.popupDescription.set('');
  }

  dismissSmartPopup(): void {
    this.showSmartPopup.set(false);
    this.store.smartPopupDismissedInSession.set(true);
  }

  acceptSmartPopup(): void {
    const description = this.popupDescription().trim();
    const match = this.matchedServicePreview();
    const mode = this.popupMode();

    this.showSmartPopup.set(false);
    this.store.smartPopupDismissedInSession.set(true);

    this.store.initBookingDraft({
      categoryId: match.categoryId,
      serviceId: match.serviceId,
      bookingMode: mode,
      additionalDetails: description,
    });

    this.router.navigateByUrl('/book');
  }
}
