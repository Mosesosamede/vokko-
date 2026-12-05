import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {LogisticsDispatchLeg} from '../../core/logistics.models';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {Booking} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-provider-receiving-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <app-vokko-header
        title="Provider receiving portal"
        subtitle="Confirm incoming items & request return riders"
        backRoute="/profile"
      />

      <main class="max-w-3xl mx-auto px-5 py-6 space-y-6">
        <!-- Facility Switcher -->
        <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[12px] font-semibold text-[#5E5E64]">Viewing facility</p>
            <button
              type="button"
              (click)="refresh()"
              class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1"
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">refresh</mat-icon>
              <span>Refresh</span>
            </button>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              (click)="selectedProviderId.set('all')"
              class="min-h-[38px] px-3.5 rounded-[11px] border text-[13px] font-semibold whitespace-nowrap shrink-0"
              [class]="
                selectedProviderId() === 'all'
                  ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                  : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64]'
              "
            >
              All facilities
            </button>
            @for (prov of store.providers(); track prov.id) {
              <button
                type="button"
                (click)="selectedProviderId.set(prov.id)"
                class="min-h-[38px] px-3.5 rounded-[11px] border text-[13px] font-semibold whitespace-nowrap shrink-0"
                [class]="
                  selectedProviderId() === prov.id
                    ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                    : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64]'
                "
              >
                {{ prov.name }}
              </button>
            }
          </div>
        </section>

        <!-- Arrivals Awaiting Provider Confirmation -->
        <section class="space-y-3">
          <h2 class="text-[17px] font-bold text-[#111113]">
            Incoming rider arrivals ({{ awaitingConfirmationItems().length }})
          </h2>

          @for (item of awaitingConfirmationItems(); track item.booking.id) {
            <article class="bg-white border-2 border-[#F5B800]/35 rounded-[20px] p-5 shadow-[0_4px_18px_rgba(245,184,0,0.08)] space-y-4">
              <div class="flex items-start justify-between gap-3">
                <div class="space-y-1">
                  <p class="text-[12px] font-bold text-[#8A5E00]">
                    A rider has arrived with a customer's order.
                  </p>
                  <h3 class="text-[19px] font-extrabold text-[#111113]">
                    Have you received the customer's items?
                  </h3>
                </div>
                @if (item.leg.deliveryVerification.fallbackTriggeredAt) {
                  <span class="px-2.5 py-1 rounded-[8px] bg-[#FFF5DF] text-[#C78316] text-[11px] font-bold shrink-0">
                    Timeout fallback
                  </span>
                }
              </div>

              <div class="grid grid-cols-2 gap-3 p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-[13px]">
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Customer's name</p>
                  <p class="font-bold text-[#111113] mt-0.5">{{ store.profile().fullName }}</p>
                </div>
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Rider's name</p>
                  <p class="font-bold text-[#111113] mt-0.5">
                    {{ item.leg.rider?.name ?? 'Assigned rider' }}
                  </p>
                </div>
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Order reference</p>
                  <p class="font-bold text-[#111113] tabular-nums mt-0.5">{{ item.booking.reference }}</p>
                </div>
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Received items / service</p>
                  <p class="font-bold text-[#111113] mt-0.5 truncate">{{ item.booking.serviceName }}</p>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  (click)="confirmReceived(item.booking)"
                  class="h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">check_circle</mat-icon>
                  <span>Confirm goods received</span>
                </button>
                <button
                  type="button"
                  (click)="toggleProblem(item.booking.id)"
                  class="h-[50px] rounded-[14px] bg-white border border-[#E4DFC8] hover:border-[#D64545] text-[#D64545] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">report_problem</mat-icon>
                  <span>Report a problem</span>
                </button>
              </div>

              @if (reportingId() === item.booking.id) {
                <div class="p-3.5 rounded-[14px] bg-[#FDECEC]/65 border border-[#F5B7B7] space-y-2.5">
                  <p class="text-[13px] font-medium text-[#111113]">
                    Reporting a problem pauses wallet capture and rider payout until support resolves it.
                  </p>
                  <button
                    type="button"
                    (click)="reportProblem(item.booking)"
                    class="w-full h-11 rounded-[12px] bg-[#D64545] text-white text-[13px] font-semibold"
                  >
                    Submit issue & pause payout
                  </button>
                </div>
              }
            </article>
          } @empty {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center space-y-2">
              <p class="text-[14px] font-semibold text-[#111113]">No rider arrivals awaiting confirmation</p>
              <p class="text-[13px] text-[#5E5E64]">
                When a rider reaches a provider facility or customer confirmation times out, it appears here.
              </p>
            </div>
          }
        </section>

        <!-- Confirmed Orders at Provider Ready for Return Delivery -->
        <section class="space-y-3">
          <h2 class="text-[17px] font-bold text-[#111113]">
            Active orders & return dispatch ({{ activeFacilityOrders().length }})
          </h2>

          @for (item of activeFacilityOrders(); track item.booking.id) {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[12px] font-semibold text-[#5E5E64] tabular-nums">
                  {{ item.booking.reference }} · {{ store.getProvider(item.booking.providerId)?.name }}
                </p>
                <p class="text-[15px] font-bold text-[#111113] truncate mt-0.5">
                  {{ item.booking.serviceName }} · {{ store.profile().fullName }}
                </p>
                <p class="text-[12px] font-semibold text-[#8A5E00] mt-0.5">
                  {{ logistics.getSimpleCustomerHeadline(item.leg) }}
                </p>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                @if (canDispatchReturn(item.booking)) {
                  <button
                    type="button"
                    (click)="dispatchReturnRider(item.booking)"
                    class="min-h-[42px] px-4 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-semibold"
                  >
                    Request return rider
                  </button>
                }
                <a
                  [routerLink]="['/bookings', item.booking.id, 'track']"
                  class="min-h-[42px] px-3.5 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center"
                >
                  Open tracker
                </a>
              </div>
            </div>
          } @empty {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center">
              <p class="text-[13px] text-[#5E5E64]">No active facility pickup/return dispatches yet.</p>
            </div>
          }
        </section>
      </main>
    </div>
  `,
})
export class ProviderReceivingPage implements OnInit {
  readonly store = inject(VokkoStore);
  readonly logistics = inject(LogisticsTrackingService);
  private readonly router = inject(Router);

  readonly selectedProviderId = signal<string>('all');
  readonly reportingId = signal<string | null>(null);

  readonly scopedItems = computed(() => {
    const scope = this.selectedProviderId();
    const out: {booking: Booking; leg: LogisticsDispatchLeg}[] = [];
    for (const bk of this.store.bookings()) {
      if (bk.status === 'cancelled' || !bk.pickupDeliveryIncluded) continue;
      if (scope !== 'all' && bk.providerId !== scope) continue;
      const prov = this.store.getProvider(bk.providerId);
      if (!prov) continue;
      const rec = this.logistics.getBookingLogistics(bk, prov);
      const leg = rec.legs.provider_to_customer ?? rec.legs.customer_to_provider;
      if (leg) {
        out.push({booking: bk, leg});
      }
    }
    return out;
  });

  readonly awaitingConfirmationItems = computed(() =>
    this.scopedItems().filter(
      (i) =>
        i.leg.legType === 'customer_to_provider' &&
        (i.leg.state === 'awaiting_delivery_confirmation' ||
          Boolean(i.leg.deliveryVerification.fallbackTriggeredAt)),
    ),
  );

  readonly activeFacilityOrders = computed(() =>
    this.scopedItems().filter(
      (i) =>
        !(
          i.leg.legType === 'customer_to_provider' &&
          (i.leg.state === 'awaiting_delivery_confirmation' ||
            Boolean(i.leg.deliveryVerification.fallbackTriggeredAt))
        ),
    ),
  );

  ngOnInit(): void {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    await this.logistics.syncProviderIncomingDeliveries();
  }

  toggleProblem(bookingId: string): void {
    this.reportingId.set(this.reportingId() === bookingId ? null : bookingId);
  }

  async confirmReceived(booking: Booking): Promise<void> {
    const prov = this.store.getProvider(booking.providerId);
    if (!prov) return;
    await this.logistics.verifyDelivery(booking, 'customer_to_provider', true, {
      name: prov.name,
      role: 'provider',
    });
  }

  async reportProblem(booking: Booking): Promise<void> {
    const prov = this.store.getProvider(booking.providerId);
    if (!prov) return;
    this.reportingId.set(null);
    await this.logistics.verifyDelivery(
      booking,
      'customer_to_provider',
      false,
      {name: prov.name, role: 'provider'},
      'Provider reported an issue receiving the customer items.',
    );
  }

  canDispatchReturn(booking: Booking): boolean {
    const existing = this.logistics.getLeg(booking.id, 'provider_to_customer');
    return this.logistics.canRequestDispatch(booking, 'provider_to_customer', existing).allowed;
  }

  async dispatchReturnRider(booking: Booking): Promise<void> {
    const prov = this.store.getProvider(booking.providerId);
    if (!prov) return;
    const res = await this.logistics.requestDispatch(booking, prov, 'provider_to_customer');
    if (res.ok) {
      await this.router.navigate(['/bookings', booking.id, 'track']);
    }
  }
}
