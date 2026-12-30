import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {Booking, BookingStatus} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

type BookingTab = 'all' | 'upcoming' | 'active' | 'completed' | 'cancelled';

@Component({
  selector: 'app-bookings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[92px] lg:pb-12">
      <app-desktop-topbar />

      <header class="bg-white border-b border-[#E6E6DF] sticky top-0 lg:top-16 z-30">
        <div class="max-w-5xl mx-auto px-5 lg:px-8 pt-4 pb-3 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h1 class="text-[24px] font-bold text-[#111113]">Bookings</h1>
            <div class="flex items-center gap-2">
              @if (store.customerApi.hasLiveSession()) {
                <button
                  type="button"
                  (click)="refreshHistory()"
                  [disabled]="store.bookingsStatus() === 'loading'"
                  aria-label="Refresh booking history"
                  class="min-h-[40px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <mat-icon
                    class="!text-[16px] !w-4 !h-4"
                    [class.animate-spin]="store.bookingsStatus() === 'loading'"
                  >
                    refresh
                  </mat-icon>
                  <span class="hidden sm:inline">Refresh</span>
                </button>
              }
              <a
                routerLink="/book"
                class="lg:hidden min-h-[40px] px-3.5 rounded-[10px] bg-[#F5B800] text-black text-[13px] font-semibold inline-flex items-center gap-1"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                <span>New request</span>
              </a>
            </div>
          </div>

          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            @for (t of tabs; track t.key) {
              <button
                type="button"
                (click)="activeTab.set(t.key)"
                class="h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
                [class]="
                  activeTab() === t.key
                    ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                    : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                "
              >
                {{ t.label }}
              </button>
            }
          </div>
        </div>
      </header>

      <main class="max-w-5xl mx-auto px-5 lg:px-8 py-5 space-y-6">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Showing your last loaded bookings.</span>
          </div>
        }

        @if (callbackBanner(); as banner) {
          <div
            class="p-3.5 rounded-[14px] border text-[13px] flex items-center justify-between gap-3"
            [class]="
              banner.kind === 'success'
                ? 'bg-[#E8F8EE] border-[#B6E6C6] text-[#16834A]'
                : banner.kind === 'error' || banner.kind === 'failed'
                  ? 'bg-[#FDECEC] border-[#F5B7B7] text-[#D64545]'
                  : 'bg-[#FFF5DF] border-[#EED9A5] text-[#6E4900]'
            "
          >
            <span class="font-semibold">{{ banner.message }}</span>
            @if (banner.kind === 'pending' || banner.kind === 'error') {
              <button
                type="button"
                (click)="verifyCallbackRef(callbackRef())"
                class="px-3 py-1.5 rounded-[8px] bg-white text-[#111113] text-[12px] font-bold shrink-0"
              >
                Verify again
              </button>
            }
          </div>
        }

        @if (store.bookingsStatus() === 'error') {
          <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2">
            <span>{{ store.bookingsError() || 'Could not refresh your bookings right now.' }}</span>
            <button
              type="button"
              (click)="refreshHistory()"
              class="px-3 py-1.5 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        <!-- Open requests awaiting offer acceptance -->
        @if (activeTab() === 'all' && store.openRequests().length > 0) {
          <section class="space-y-2.5">
            <h2 class="text-[15px] font-semibold text-[#111113]">
              Open requests ({{ store.openRequests().length }})
            </h2>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              @for (req of store.openRequests(); track req.id) {
                <a
                  [routerLink]="['/requests', req.id, 'offers']"
                  class="bg-gradient-to-r from-[#FEF6D8] to-[#FFFDF2] border border-[#FDE68A] hover:border-[#F5B800] rounded-[18px] p-4 flex items-center justify-between gap-3 shadow-[0_3px_12px_rgba(245,184,0,0.06)] transition-all"
                >
                  <div class="min-w-0">
                    <p class="text-[12px] font-semibold text-[#6E4900] tabular-nums inline-flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full bg-[#16834A] animate-pulse shrink-0"></span>
                      <span>
                        {{ req.reference }} · {{ store.getOffersForRequest(req.id).length }} offers
                        @if (req.bookingMode === 'instant') {
                          <span class="text-[#C78316]"> · Instant Service</span>
                        }
                      </span>
                    </p>
                    <p class="text-[16px] font-bold text-[#111113] truncate mt-0.5">
                      {{ req.serviceName }}
                    </p>
                    <p class="text-[13px] text-[#5E5E64] tabular-nums">
                      @if (req.scheduledDate) {
                        <span>{{ req.scheduledDate }}</span>
                      }
                      @if (req.scheduledSlot) {
                        <span> · {{ req.scheduledSlot }}</span>
                      }
                    </p>
                  </div>
                  <span class="min-h-[38px] px-3.5 rounded-[11px] bg-[#F5B800] text-black text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 shadow-[0_2px_8px_rgba(245,184,0,0.2)]">
                    <span>Compare</span>
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
                  </span>
                </a>
              }
            </div>
          </section>
        }

        <section class="space-y-3">
          @if (store.bookingsStatus() === 'loading' && store.bookings().length === 0) {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div class="h-32 rounded-[18px] bg-white border border-[#E6E6DF] animate-pulse"></div>
              <div class="h-32 rounded-[18px] bg-white border border-[#E6E6DF] animate-pulse"></div>
            </div>
          } @else if (filteredBookings().length > 0) {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              @for (bk of filteredBookings(); track bk.id) {
                <article
                  class="bg-white border border-[#E6E6DF] hover:border-[#FDE68A] rounded-[18px] p-4 shadow-[0_3px_12px_rgba(17,17,19,0.04)] hover:shadow-[0_6px_20px_rgba(17,17,19,0.07)] transition-all flex flex-col justify-between gap-3"
                >
                  <a [routerLink]="['/bookings', bk.id]" class="block space-y-3">
                    <div class="flex items-start justify-between gap-3">
                      <div class="flex items-start gap-3 min-w-0">
                        <div class="w-10 h-10 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0 mt-0.5">
                          <mat-icon class="!text-[20px] !w-5 !h-5">{{ statusIcon(bk.status) }}</mat-icon>
                        </div>
                        <div class="min-w-0">
                          <p class="text-[12px] text-[#5E5E64] tabular-nums">
                            {{ bk.reference }}
                            @if (bk.bookingMode === 'instant') {
                              <span class="font-semibold text-[#C78316]"> · Instant Service</span>
                            }
                          </p>
                          <h3 class="text-[16px] font-semibold text-[#111113] truncate mt-0.5">
                            {{ bk.serviceName }}
                          </h3>
                          <p class="text-[13px] text-[#5E5E64] truncate mt-0.5">
                            {{ providerBranchLabel(bk) }}
                            @if (logisticsSummary(bk); as logLabel) {
                              <span class="text-[#8A5E00] font-medium"> · {{ logLabel }}</span>
                            }
                          </p>
                        </div>
                      </div>
                      <div class="text-right shrink-0">
                        <p class="text-[16px] font-bold text-[#111113] tabular-nums">
                          @if (store.getBookingTotal(bk) > 0) {
                            {{ store.formatNgn(store.getBookingTotal(bk)) }}
                          } @else {
                            <span class="text-[13px] font-semibold text-[#5E5E64]">Pending</span>
                          }
                        </p>
                        <p
                          class="text-[11px] font-semibold capitalize mt-0.5"
                          [class]="paymentColorClass(bk.paymentStatus)"
                        >
                          {{ paymentLabel(bk.paymentStatus) }}
                        </p>
                      </div>
                    </div>

                    <div class="pt-2.5 border-t border-[#E6E6DF] flex items-center justify-between gap-2 text-[13px]">
                      <span class="text-[#5E5E64] tabular-nums inline-flex items-center gap-1.5 min-w-0 truncate">
                        <mat-icon class="!text-[16px] !w-4 !h-4 shrink-0">calendar_today</mat-icon>
                        <span class="truncate">
                          {{ bk.scheduledDate || bk.createdAt || 'Unscheduled' }}
                          @if (bk.scheduledSlot) {
                            <span> · {{ bk.scheduledSlot }}</span>
                          }
                        </span>
                      </span>

                      <span
                        class="font-semibold inline-flex items-center gap-1 shrink-0"
                        [class]="statusColorClass(bk.status)"
                      >
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">{{ statusIcon(bk.status) }}</mat-icon>
                        {{ statusLabel(bk.status) }}
                      </span>
                    </div>
                  </a>

                  <div class="flex items-center justify-between gap-2 pt-1">
                    <a
                      [routerLink]="['/bookings', bk.id]"
                      class="text-[12px] font-semibold text-[#5E5E64] hover:text-[#111113] inline-flex items-center gap-1"
                    >
                      <span>View details</span>
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">chevron_right</mat-icon>
                    </a>
                    @if (bk.pickupDeliveryIncluded && bk.status !== 'cancelled') {
                      <a
                        [routerLink]="['/bookings', bk.id, 'track']"
                        class="min-h-[38px] px-3.5 rounded-[11px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[12px] font-semibold inline-flex items-center gap-1.5"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">two_wheeler</mat-icon>
                        <span>Track rider</span>
                      </a>
                    }
                  </div>
                </article>
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-10 text-center space-y-3">
              <mat-icon class="!text-[44px] !w-11 !h-11 text-[#919198]">event_available</mat-icon>
              <h3 class="text-[17px] font-semibold text-[#111113]">No bookings in this view</h3>
              <p class="text-[14px] text-[#5E5E64]">
                Start a new service request to receive offers from trusted professionals.
              </p>
              <a
                routerLink="/book"
                class="inline-flex items-center justify-center min-h-[48px] px-5 rounded-[14px] bg-[#F5B800] text-black text-[14px] font-semibold"
              >
                Book a service
              </a>
            </div>
          }
        </section>
      </main>

      <app-bottom-nav />
    </div>
  `,
})
export class BookingsPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly logistics = inject(LogisticsTrackingService);
  private readonly route = inject(ActivatedRoute);
  readonly activeTab = signal<BookingTab>('all');
  readonly callbackRef = signal('');
  readonly callbackBanner = signal<{
    kind: 'verifying' | 'success' | 'pending' | 'failed' | 'cancelled' | 'error';
    message: string;
  } | null>(null);

  readonly tabs: {key: BookingTab; label: string}[] = [
    {key: 'all', label: 'All'},
    {key: 'upcoming', label: 'Upcoming'},
    {key: 'active', label: 'Active'},
    {key: 'completed', label: 'Completed'},
    {key: 'cancelled', label: 'Cancelled'},
  ];

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const ref = (
      qp.get('reference') ??
      qp.get('ref') ??
      qp.get('trxref') ??
      qp.get('payment_reference') ??
      ''
    ).trim();
    if (ref) {
      this.callbackRef.set(ref);
      void this.verifyCallbackRef(ref);
    } else if (this.store.customerApi.hasLiveSession()) {
      void this.store.refreshBookings();
    }
  }

  refreshHistory(): void {
    void this.store.refreshBookings();
  }

  async verifyCallbackRef(ref: string): Promise<void> {
    if (!ref.trim()) return;
    this.callbackBanner.set({
      kind: 'verifying',
      message: `Verifying payment ${ref} with the server...`,
    });
    const res = await this.store.verifyPaymentReference(ref);
    if (!res.ok || !res.data) {
      this.callbackBanner.set({
        kind: 'error',
        message: res.error ?? 'Could not verify your payment right now.',
      });
      return;
    }
    const d = res.data;
    const pState = d.paymentState ?? d.payment?.payment_state;
    const rawStatus = String(d.status ?? d.payment?.status ?? '').toLowerCase();
    if (pState === 'payment_successful' || d.alreadyVerified === true || d.verified === true) {
      this.callbackBanner.set({
        kind: 'success',
        message: `Payment ${ref} confirmed by server.`,
      });
      void this.store.refreshBookings();
      void this.store.syncPaymentsFromBackend();
      return;
    }
    if (rawStatus === 'cancelled' || rawStatus === 'canceled') {
      this.callbackBanner.set({
        kind: 'cancelled',
        message: `Payment ${ref} was cancelled.`,
      });
      return;
    }
    if (pState === 'payment_failed' || rawStatus === 'failed') {
      this.callbackBanner.set({
        kind: 'failed',
        message: `Payment ${ref} failed. Open your booking to retry payment.`,
      });
      return;
    }
    this.callbackBanner.set({
      kind: 'pending',
      message: `Payment ${ref} is still pending verification. Tap Verify again shortly.`,
    });
  }

  readonly filteredBookings = computed(() => {
    const tab = this.activeTab();
    const list = this.store.bookings();
    if (tab === 'all') return list;
    if (tab === 'active') {
      return list.filter((b) => b.status === 'active' || b.status === 'awaiting_confirmation');
    }
    return list.filter((b) => b.status === tab);
  });

  providerBranchLabel(bk: Booking): string {
    const prov = this.store.getProvider(bk.providerId);
    const providerName = prov?.name ?? 'Provider';
    const branch = bk.branchName || prov?.facilityAddress.area;
    return branch ? `${providerName} · ${branch}` : providerName;
  }

  paymentLabel(status: Booking['paymentStatus']): string {
    switch (status) {
      case 'paid':
        return 'Paid';
      case 'reserved':
        return 'Reserved';
      case 'pending':
        return 'Payment pending';
      case 'failed':
        return 'Payment failed';
      case 'refunded':
        return 'Refunded';
    }
  }

  paymentColorClass(status: Booking['paymentStatus']): string {
    switch (status) {
      case 'paid':
        return 'text-[#16834A]';
      case 'reserved':
        return 'text-[#2877C7]';
      case 'failed':
        return 'text-[#D64545]';
      case 'refunded':
        return 'text-[#5E5E64]';
      default:
        return 'text-[#C78316]';
    }
  }

  logisticsSummary(booking: Booking): string | null {
    if (!booking.pickupDeliveryIncluded) return null;
    const leg2 = this.logistics.getLeg(booking.id, 'provider_to_customer');
    if (leg2) {
      return `Return: ${this.logistics.getCustomerStateLabel(leg2.state)}`;
    }
    const leg1 = this.logistics.getLeg(booking.id, 'customer_to_provider');
    if (leg1) {
      return this.logistics.getCustomerStateLabel(leg1.state);
    }
    return 'Pickup scheduled';
  }

  statusLabel(status: BookingStatus): string {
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

  statusIcon(status: BookingStatus): string {
    switch (status) {
      case 'upcoming':
        return 'schedule';
      case 'active':
        return 'directions_run';
      case 'awaiting_confirmation':
        return 'task_alt';
      case 'completed':
        return 'check_circle';
      case 'cancelled':
        return 'cancel';
    }
  }

  statusColorClass(status: BookingStatus): string {
    switch (status) {
      case 'upcoming':
        return 'text-[#2877C7]';
      case 'active':
        return 'text-[#8A5E00]';
      case 'awaiting_confirmation':
        return 'text-[#C78316]';
      case 'completed':
        return 'text-[#16834A]';
      case 'cancelled':
        return 'text-[#D64545]';
    }
  }
}
