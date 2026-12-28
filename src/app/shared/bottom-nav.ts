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
  selector: 'app-bottom-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, RouterLinkActive],
  template: `
    <nav
      aria-label="Primary navigation"
      class="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] rounded-t-[22px] shadow-[0_-6px_24px_rgba(17,17,19,0.06)] pb-safe"
    >
      <div class="grid grid-cols-5 h-[72px] max-w-lg mx-auto px-1.5">
        <!-- Home -->
        <a
          routerLink="/"
          routerLinkActive="text-[#8A5E00]"
          [routerLinkActiveOptions]="{exact: true}"
          #rlaHome="routerLinkActive"
          data-nav-tab="home"
          (click)="animateNav('home', $event)"
          class="ig-nav-item relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors"
          [class]="rlaHome.isActive ? 'text-[#8A5E00]' : 'text-[#74747A] hover:text-[#111113]'"
        >
          <span
            class="ig-icon-wrap relative px-3.5 py-1 rounded-[13px] flex items-center justify-center"
            [class]="rlaHome.isActive ? 'bg-[#FEF6D8]' : 'bg-transparent'"
          >
            <span
              aria-hidden="true"
              class="ig-ripple pointer-events-none absolute inset-0 rounded-[13px] bg-[#F5B800]/20 opacity-0"
            ></span>
            <mat-icon
              class="!text-[22px] !w-[22px] !h-[22px] relative z-10 transition-transform duration-200"
              [class]="rlaHome.isActive ? 'scale-105' : ''"
            >
              home
            </mat-icon>
          </span>
          <span
            class="text-[11px] leading-none whitespace-nowrap transition-all duration-200"
            [class]="rlaHome.isActive ? 'font-bold text-[#8A5E00]' : 'font-semibold'"
          >
            Home
          </span>
          <span
            aria-hidden="true"
            class="ig-indicator h-[3px] rounded-full bg-[#F5B800] transition-all duration-300"
            [class]="rlaHome.isActive ? 'w-4 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'"
          ></span>
        </a>

        <!-- Services -->
        <a
          routerLink="/categories"
          routerLinkActive="text-[#8A5E00]"
          #rlaServices="routerLinkActive"
          data-nav-tab="services"
          (click)="animateNav('services', $event)"
          class="ig-nav-item relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors"
          [class]="rlaServices.isActive ? 'text-[#8A5E00]' : 'text-[#74747A] hover:text-[#111113]'"
        >
          <span
            class="ig-icon-wrap relative px-3.5 py-1 rounded-[13px] flex items-center justify-center"
            [class]="rlaServices.isActive ? 'bg-[#FEF6D8]' : 'bg-transparent'"
          >
            <span
              aria-hidden="true"
              class="ig-ripple pointer-events-none absolute inset-0 rounded-[13px] bg-[#F5B800]/20 opacity-0"
            ></span>
            <mat-icon
              class="!text-[22px] !w-[22px] !h-[22px] relative z-10 transition-transform duration-200"
              [class]="rlaServices.isActive ? 'scale-105' : ''"
            >
              grid_view
            </mat-icon>
          </span>
          <span
            class="text-[11px] leading-none whitespace-nowrap transition-all duration-200"
            [class]="rlaServices.isActive ? 'font-bold text-[#8A5E00]' : 'font-semibold'"
          >
            Services
          </span>
          <span
            aria-hidden="true"
            class="ig-indicator h-[3px] rounded-full bg-[#F5B800] transition-all duration-300"
            [class]="rlaServices.isActive ? 'w-4 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'"
          ></span>
        </a>

        <!-- Bookings -->
        <a
          routerLink="/bookings"
          routerLinkActive="text-[#8A5E00]"
          #rlaBookings="routerLinkActive"
          data-nav-tab="bookings"
          (click)="animateNav('bookings', $event)"
          class="ig-nav-item relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors"
          [class]="rlaBookings.isActive ? 'text-[#8A5E00]' : 'text-[#74747A] hover:text-[#111113]'"
        >
          <span
            class="ig-icon-wrap relative px-3.5 py-1 rounded-[13px] flex items-center justify-center"
            [class]="rlaBookings.isActive ? 'bg-[#FEF6D8]' : 'bg-transparent'"
          >
            <span
              aria-hidden="true"
              class="ig-ripple pointer-events-none absolute inset-0 rounded-[13px] bg-[#F5B800]/20 opacity-0"
            ></span>
            <mat-icon
              class="!text-[22px] !w-[22px] !h-[22px] relative z-10 transition-transform duration-200"
              [class]="rlaBookings.isActive ? 'scale-105' : ''"
            >
              event_available
            </mat-icon>
          </span>
          <span
            class="text-[11px] leading-none whitespace-nowrap transition-all duration-200"
            [class]="rlaBookings.isActive ? 'font-bold text-[#8A5E00]' : 'font-semibold'"
          >
            Bookings
          </span>
          <span
            aria-hidden="true"
            class="ig-indicator h-[3px] rounded-full bg-[#F5B800] transition-all duration-300"
            [class]="rlaBookings.isActive ? 'w-4 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'"
          ></span>
        </a>

        <!-- Notifications -->
        <a
          routerLink="/activity"
          routerLinkActive="text-[#8A5E00]"
          #rlaNotifications="routerLinkActive"
          data-nav-tab="notifications"
          (click)="animateNav('notifications', $event)"
          class="ig-nav-item relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors"
          [class]="rlaNotifications.isActive ? 'text-[#8A5E00]' : 'text-[#74747A] hover:text-[#111113]'"
        >
          <span
            class="ig-icon-wrap relative px-3.5 py-1 rounded-[13px] flex items-center justify-center"
            [class]="rlaNotifications.isActive ? 'bg-[#FEF6D8]' : 'bg-transparent'"
          >
            <span
              aria-hidden="true"
              class="ig-ripple pointer-events-none absolute inset-0 rounded-[13px] bg-[#F5B800]/20 opacity-0"
            ></span>
            <mat-icon
              class="!text-[22px] !w-[22px] !h-[22px] relative z-10 transition-transform duration-200"
              [class]="rlaNotifications.isActive ? 'scale-105' : ''"
            >
              notifications_none
            </mat-icon>
            @if (store.unreadNotificationCount() > 0) {
              <span
                class="ig-badge absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F5B800] text-black text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white z-20"
              >
                {{ store.unreadNotificationCount() }}
              </span>
            }
          </span>
          <span
            class="text-[11px] leading-none whitespace-nowrap transition-all duration-200"
            [class]="rlaNotifications.isActive ? 'font-bold text-[#8A5E00]' : 'font-semibold'"
          >
            Alerts
          </span>
          <span
            aria-hidden="true"
            class="ig-indicator h-[3px] rounded-full bg-[#F5B800] transition-all duration-300"
            [class]="rlaNotifications.isActive ? 'w-4 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'"
          ></span>
        </a>

        <!-- Profile (mini circular user avatar ring) -->
        <a
          routerLink="/profile"
          routerLinkActive="text-[#8A5E00]"
          #rlaProfile="routerLinkActive"
          data-nav-tab="profile"
          (click)="animateNav('profile', $event)"
          class="ig-nav-item relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors"
          [class]="rlaProfile.isActive ? 'text-[#8A5E00]' : 'text-[#74747A] hover:text-[#111113]'"
        >
          <span
            class="ig-icon-wrap relative px-3 py-1 rounded-[13px] flex items-center justify-center"
            [class]="rlaProfile.isActive ? 'bg-[#FEF6D8]' : 'bg-transparent'"
          >
            <span
              aria-hidden="true"
              class="ig-ripple pointer-events-none absolute inset-0 rounded-[13px] bg-[#F5B800]/20 opacity-0"
            ></span>
            <span
              class="relative z-10 w-[23px] h-[23px] rounded-full flex items-center justify-center text-[10px] font-extrabold transition-all duration-200 overflow-hidden"
              [class]="
                rlaProfile.isActive
                  ? 'bg-[#F5B800] text-black ring-2 ring-[#F5B800] ring-offset-2 ring-offset-[#FEF6D8]'
                  : 'bg-[#ECECE5] text-[#47474D] border border-[#DFDFD7]'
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
          </span>
          <span
            class="text-[11px] leading-none whitespace-nowrap transition-all duration-200"
            [class]="rlaProfile.isActive ? 'font-bold text-[#8A5E00]' : 'font-semibold'"
          >
            Profile
          </span>
          <span
            aria-hidden="true"
            class="ig-indicator h-[3px] rounded-full bg-[#F5B800] transition-all duration-300"
            [class]="rlaProfile.isActive ? 'w-4 opacity-100 scale-x-100' : 'w-0 opacity-0 scale-x-0'"
          ></span>
        </a>
      </div>
    </nav>
  `,
})
export class BottomNav {
  readonly store = inject(VokkoStore);
  private readonly navMotion = inject(NavMotion);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);

  constructor() {
    afterNextRender(() => {
      const tab = this.currentTabForUrl(this.router.url);
      if (tab && this.navMotion.consumeIfRecent(tab, 'bottom')) {
        const anchor = this.host.nativeElement.querySelector(
          `[data-nav-tab="${tab}"]`,
        ) as HTMLElement | null;
        this.navMotion.playTabSpring(tab, anchor);
      }
    });
  }

  animateNav(tab: NavTabKey, event: Event): void {
    this.navMotion.markTriggered(tab, 'bottom');
    this.navMotion.playTabSpring(tab, event.currentTarget as HTMLElement | null);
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
