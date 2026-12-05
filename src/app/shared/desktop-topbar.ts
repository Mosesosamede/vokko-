import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink, RouterLinkActive} from '@angular/router';
import {VokkoStore} from '../core/vokko-store';
import {NavMotion, NavTabKey} from './nav-motion';

@Component({
  selector: 'app-desktop-topbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, RouterLinkActive],
  template: `
    <header
      class="hidden lg:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E8EEEB]"
    >
      <div class="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between gap-8">
        <a
          routerLink="/"
          class="inline-flex flex-col items-start whitespace-nowrap shrink-0 group"
        >
          <span class="text-[20px] font-extrabold tracking-tight text-[#087F5B] leading-none">
            Vokko
          </span>
          <svg
            viewBox="0 0 54 6"
            fill="none"
            aria-hidden="true"
            class="w-[54px] h-[6px] mt-0.5 transition-transform group-hover:scale-x-105 origin-left"
          >
            <path
              d="M 1 3.5 L 40 3.5 C 45 3.5, 49 2.5, 51 1"
              [attr.stroke]="store.darkMode() ? '#34D399' : '#087F5B'"
              stroke-width="1.8"
              stroke-linecap="round"
            />
            <circle cx="51" cy="1" r="1.2" [attr.fill]="store.darkMode() ? '#34D399' : '#087F5B'" />
          </svg>
        </a>

        <nav aria-label="Desktop navigation" class="flex items-center gap-2">
          <!-- Home -->
          <a
            routerLink="/"
            routerLinkActive="text-[#087F5B]"
            [routerLinkActiveOptions]="{exact: true}"
            #rlaTopHome="routerLinkActive"
            data-nav-tab="home"
            (click)="animateTab('home', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopHome.isActive
                ? 'bg-[#E6F4EF] text-[#087F5B]'
                : 'text-[#75827C] hover:text-[#17211D] hover:bg-[#F8FAF9]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">home</mat-icon>
            </span>
            <span>Home</span>
          </a>

          <!-- Bookings -->
          <a
            routerLink="/bookings"
            routerLinkActive="text-[#087F5B]"
            #rlaTopBookings="routerLinkActive"
            data-nav-tab="bookings"
            (click)="animateTab('bookings', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopBookings.isActive
                ? 'bg-[#E6F4EF] text-[#087F5B]'
                : 'text-[#75827C] hover:text-[#17211D] hover:bg-[#F8FAF9]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">event_available</mat-icon>
            </span>
            <span>Bookings</span>
          </a>

          <!-- Activity -->
          <a
            routerLink="/activity"
            routerLinkActive="text-[#087F5B]"
            #rlaTopActivity="routerLinkActive"
            data-nav-tab="activity"
            (click)="animateTab('activity', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopActivity.isActive
                ? 'bg-[#E6F4EF] text-[#087F5B]'
                : 'text-[#75827C] hover:text-[#17211D] hover:bg-[#F8FAF9]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">bolt</mat-icon>
            </span>
            <span>Activity</span>
            @if (store.unreadNotificationCount() > 0) {
              <span class="ig-badge min-w-[18px] h-[18px] px-1 rounded-full bg-[#087F5B] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                {{ store.unreadNotificationCount() }}
              </span>
            }
          </a>

          <!-- Payments -->
          <a
            routerLink="/wallet"
            routerLinkActive="text-[#087F5B]"
            #rlaTopWallet="routerLinkActive"
            data-nav-tab="wallet"
            (click)="animateTab('wallet', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopWallet.isActive
                ? 'bg-[#E6F4EF] text-[#087F5B]'
                : 'text-[#75827C] hover:text-[#17211D] hover:bg-[#F8FAF9]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">account_balance_wallet</mat-icon>
            </span>
            <span>Payments</span>
          </a>

          <!-- Profile -->
          <a
            routerLink="/profile"
            routerLinkActive="text-[#087F5B]"
            #rlaTopProfile="routerLinkActive"
            data-nav-tab="profile"
            (click)="animateTab('profile', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopProfile.isActive
                ? 'bg-[#E6F4EF] text-[#087F5B]'
                : 'text-[#75827C] hover:text-[#17211D] hover:bg-[#F8FAF9]'
            "
          >
            <span
              class="ig-icon-wrap w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-extrabold overflow-hidden group-hover:scale-110"
              [class]="
                rlaTopProfile.isActive
                  ? 'bg-[#087F5B] text-white ring-2 ring-[#087F5B]/35'
                  : 'bg-[#EEF3F0] text-[#5C6A64]'
              "
            >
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
            </span>
            <span>Profile</span>
          </a>
        </nav>

        <div class="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            (click)="store.toggleDarkMode()"
            [attr.aria-label]="store.darkMode() ? 'Switch to light mode' : 'Switch to dark mode'"
            [attr.aria-pressed]="store.darkMode()"
            [attr.title]="store.darkMode() ? 'Light mode' : 'Dark mode'"
            class="w-10 h-10 rounded-[12px] bg-[#F8FAF9] border border-[#E8EEEB] hover:border-[#087F5B] hover:bg-[#E6F4EF]/60 active:scale-95 transition-all flex items-center justify-center shrink-0"
            [class]="store.darkMode() ? 'text-[#FBBF24]' : 'text-[#17211D]'"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">
              {{ store.darkMode() ? 'light_mode' : 'dark_mode' }}
            </mat-icon>
          </button>

          <button
            type="button"
            (click)="startBooking()"
            class="min-h-[44px] px-5 rounded-[14px] bg-[#087F5B] hover:bg-[#066447] active:scale-95 text-white text-[14px] font-semibold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add</mat-icon>
            <span>Book a service</span>
          </button>
        </div>
      </div>
    </header>
  `,
})
export class DesktopTopbar {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  private readonly navMotion = inject(NavMotion);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => {
      const tab = this.currentTabForUrl(this.router.url);
      if (tab && this.navMotion.consumeIfRecent(tab, 'top')) {
        const anchor = this.host.nativeElement.querySelector(
          `[data-nav-tab="${tab}"]`,
        ) as HTMLElement | null;
        this.navMotion.playTabSpring(tab, anchor);
      }
    });
  }

  animateTab(tab: NavTabKey, event: Event): void {
    this.navMotion.markTriggered(tab, 'top');
    this.navMotion.playTabSpring(tab, event.currentTarget as HTMLElement | null);
  }

  startBooking(): void {
    this.store.initBookingDraft();
    this.router.navigateByUrl('/book');
  }

  private currentTabForUrl(url: string): NavTabKey | null {
    if (url === '/' || url.startsWith('/?')) return 'home';
    if (url.startsWith('/bookings')) return 'bookings';
    if (url.startsWith('/activity')) return 'activity';
    if (url.startsWith('/wallet') || url.startsWith('/payments')) return 'wallet';
    if (url.startsWith('/profile')) return 'profile';
    return null;
  }
}
