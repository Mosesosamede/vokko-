import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {ActivityCategory, ActivityNotification} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

type ActivityTab = 'all' | ActivityCategory;

@Component({
  selector: 'app-activity-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[92px] lg:pb-12">
      <app-desktop-topbar />

      <header class="bg-white border-b border-[#E6E6DF] sticky top-0 lg:top-16 z-30">
        <div class="max-w-4xl mx-auto px-5 lg:px-8 pt-4 pb-3 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <h1 class="text-[24px] font-bold text-[#111113]">Notifications</h1>
            @if (store.unreadNotificationCount() > 0) {
              <button
                type="button"
                (click)="markAllRead()"
                class="min-h-[40px] px-3 rounded-[10px] text-[13px] font-semibold text-[#8A5E00] hover:bg-[#FEF6D8] transition-colors whitespace-nowrap"
              >
                Mark all as read
              </button>
            }
          </div>

          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            @for (tab of tabs; track tab.key) {
              <button
                type="button"
                (click)="activeTab.set(tab.key)"
                class="h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
                [class]="
                  activeTab() === tab.key
                    ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                    : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                "
              >
                {{ tab.label }}
              </button>
            }
          </div>
        </div>
      </header>

      <main class="max-w-4xl mx-auto px-5 lg:px-8 py-5 space-y-3">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Reconnect to load new notifications.</span>
          </div>
        }

        @if (feedbackMessage()) {
          <div role="status" class="p-3 rounded-[12px] bg-[#FEF9E2] border border-[#FDE68A] text-[#16834A] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">check_circle</mat-icon>
            <span>{{ feedbackMessage() }}</span>
          </div>
        }

        @if (store.notificationsStatus() === 'loading' && store.notifications().length === 0) {
          <div class="space-y-3">
            <div class="h-20 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
            <div class="h-20 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
          </div>
        } @else if (store.notificationsStatus() === 'error' && store.notifications().length === 0) {
          <div class="bg-white border border-[#F5B7B7] rounded-[16px] p-8 text-center space-y-3">
            <mat-icon class="!text-[40px] !w-10 !h-10 text-[#D64545]">cloud_off</mat-icon>
            <p class="text-[14px] text-[#5E5E64]">
              {{ store.notificationsError() || 'Could not load notifications right now.' }}
            </p>
            <button
              type="button"
              (click)="store.refreshNotifications()"
              class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold"
            >
              Retry
            </button>
          </div>
        } @else {
          @for (item of filteredItems(); track item.id) {
            <article
              class="rounded-[16px] border p-4 transition-all flex items-start gap-3.5"
              [class]="
                item.read
                  ? 'bg-white border-[#E6E6DF]'
                  : 'bg-[#FEF6D8]/55 border-[#FDE68A]'
              "
            >
              <button
                type="button"
                (click)="openNotification(item)"
                class="flex-1 text-left flex items-start gap-3.5 min-w-0"
              >
                <div
                  class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                  [class]="item.read ? 'bg-[#FAFAF7] text-[#5E5E64]' : 'bg-[#F5B800] text-black'"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">{{ iconFor(item.category) }}</mat-icon>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="text-[15px] font-semibold text-[#111113] truncate">{{ item.title }}</h2>
                    <span class="text-[11px] text-[#5E5E64] shrink-0">{{ item.timestamp }}</span>
                  </div>
                  <p class="text-[13px] text-[#5E5E64] mt-1 leading-relaxed">{{ item.description }}</p>
                </div>
              </button>

              @if (!item.read) {
                <button
                  type="button"
                  (click)="markRead(item.id)"
                  title="Mark as read"
                  aria-label="Mark notification as read"
                  class="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8A5E00] hover:bg-white shrink-0"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">done</mat-icon>
                </button>
              }
            </article>
          } @empty {
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-10 text-center space-y-2">
              <mat-icon class="!text-[44px] !w-11 !h-11 text-[#919198]">notifications_none</mat-icon>
              <h3 class="text-[17px] font-semibold text-[#111113]">No notifications here</h3>
              <p class="text-[14px] text-[#5E5E64]">Updates on bookings, offers, and payments appear here.</p>
            </div>
          }
        }
      </main>

      <app-bottom-nav />
    </div>
  `,
})
export class ActivityPage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);
  readonly activeTab = signal<ActivityTab>('all');
  readonly feedbackMessage = signal<string | null>(null);

  readonly tabs: {key: ActivityTab; label: string}[] = [
    {key: 'all', label: 'All'},
    {key: 'bookings', label: 'Bookings'},
    {key: 'offers', label: 'Offers'},
    {key: 'payments', label: 'Payments'},
    {key: 'updates', label: 'Updates'},
  ];

  readonly filteredItems = computed(() => {
    const tab = this.activeTab();
    const list = this.store.notifications();
    return tab === 'all' ? list : list.filter((n) => n.category === tab);
  });

  iconFor(cat: ActivityCategory): string {
    switch (cat) {
      case 'bookings':
        return 'event_available';
      case 'offers':
        return 'local_offer';
      case 'payments':
        return 'receipt_long';
      case 'updates':
        return 'notifications';
    }
  }

  markRead(id: string): void {
    this.store.markNotificationRead(id);
    this.feedbackMessage.set('Notification marked as read.');
  }

  markAllRead(): void {
    this.store.markAllNotificationsRead();
    this.feedbackMessage.set('All notifications marked as read.');
  }

  openNotification(item: ActivityNotification): void {
    this.store.markNotificationRead(item.id);
    this.router.navigateByUrl(item.route);
  }
}
