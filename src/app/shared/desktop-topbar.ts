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
      class="hidden lg:block sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E6E6DF]"
    >
      <div class="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between gap-8">
        <a
          routerLink="/"
          aria-label="blimi home"
          class="inline-flex items-center whitespace-nowrap shrink-0 group"
        >
          <span class="blimi-logo-plate w-[38px] h-[38px] inline-flex items-center justify-center rounded-[10px] border border-[#E6E6DF] shadow-xs bg-[#111113] p-1 group-hover:border-[#F5B800] transition-colors">
            <img
              src="/blimi.png"
              alt="blimi"
              referrerpolicy="no-referrer"
              class="w-full h-full object-contain block"
            />
          </span>
        </a>

        <nav aria-label="Desktop navigation" class="flex items-center gap-2">
          <!-- Home -->
          <a
            routerLink="/"
            routerLinkActive="text-[#8A5E00]"
            [routerLinkActiveOptions]="{exact: true}"
            #rlaTopHome="routerLinkActive"
            data-nav-tab="home"
            (click)="animateTab('home', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopHome.isActive
                ? 'bg-[#FEF6D8] text-[#8A5E00]'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">home</mat-icon>
            </span>
            <span>Home</span>
          </a>

          <!-- Services -->
          <a
            routerLink="/categories"
            routerLinkActive="text-[#8A5E00]"
            #rlaTopServices="routerLinkActive"
            data-nav-tab="services"
            (click)="animateTab('services', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopServices.isActive
                ? 'bg-[#FEF6D8] text-[#8A5E00]'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">grid_view</mat-icon>
            </span>
            <span>Services</span>
          </a>

          <!-- Bookings -->
          <a
            routerLink="/bookings"
            routerLinkActive="text-[#8A5E00]"
            #rlaTopBookings="routerLinkActive"
            data-nav-tab="bookings"
            (click)="animateTab('bookings', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopBookings.isActive
                ? 'bg-[#FEF6D8] text-[#8A5E00]'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">event_available</mat-icon>
            </span>
            <span>Bookings</span>
          </a>

          <!-- Notifications -->
          <a
            routerLink="/activity"
            routerLinkActive="text-[#8A5E00]"
            #rlaTopNotifications="routerLinkActive"
            data-nav-tab="notifications"
            (click)="animateTab('notifications', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopNotifications.isActive
                ? 'bg-[#FEF6D8] text-[#8A5E00]'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <span class="ig-icon-wrap inline-flex items-center justify-center group-hover:scale-110">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">notifications_none</mat-icon>
            </span>
            <span>Notifications</span>
            @if (store.unreadNotificationCount() > 0) {
              <span class="ig-badge min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5B800] text-black text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                {{ store.unreadNotificationCount() }}
              </span>
            }
          </a>

          <!-- Profile -->
          <a
            routerLink="/profile"
            routerLinkActive="text-[#8A5E00]"
            #rlaTopProfile="routerLinkActive"
            data-nav-tab="profile"
            (click)="animateTab('profile', $event)"
            class="ig-nav-item group relative px-3.5 py-2 rounded-[12px] text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            [class]="
              rlaTopProfile.isActive
                ? 'bg-[#FEF6D8] text-[#8A5E00]'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <span
              class="ig-icon-wrap w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-extrabold overflow-hidden group-hover:scale-110"
              [class]="
                rlaTopProfile.isActive
                  ? 'bg-[#F5B800] text-black ring-2 ring-[#F5B800]/35'
                  : 'bg-[#ECECE5] text-[#47474D]'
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
            class="w-10 h-10 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/60 active:scale-95 transition-all flex items-center justify-center shrink-0"
            [class]="store.darkMode() ? 'text-[#FACC15]' : 'text-[#111113]'"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">
              {{ store.darkMode() ? 'light_mode' : 'dark_mode' }}
            </mat-icon>
          </button>

          <button
            type="button"
            (click)="startBooking()"
            class="min-h-[44px] px-5 rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] active:scale-95 text-black text-[14px] font-bold transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-2"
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
    if (url.startsWith('/categories') || url.startsWith('/services')) return 'services';
    if (url.startsWith('/bookings')) return 'bookings';
    if (url.startsWith('/activity')) return 'notifications';
    if (url.startsWith('/profile')) return 'profile';
    return null;
  }
}
