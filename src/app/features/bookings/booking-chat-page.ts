import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-booking-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] flex flex-col">
      @if (booking(); as bk) {
        <header class="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E6E6DF]">
          <div class="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <a
                [routerLink]="['/bookings', bk.id]"
                aria-label="Back to booking details"
                class="-ml-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#111113] hover:bg-[#FEF6D8] shrink-0"
              >
                <mat-icon>arrow_back</mat-icon>
              </a>
              <div class="min-w-0">
                <h1 class="text-[16px] font-bold text-[#111113] truncate">
                  {{ provider()?.name ?? 'Booking messaging' }}
                </h1>
                <p class="text-[12px] text-[#5E5E64] truncate tabular-nums">
                  {{ bk.reference }} · {{ bk.serviceName }}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main class="flex-1 max-w-3xl w-full mx-auto px-5 py-8">
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 space-y-4 text-center">
            <div class="w-12 h-12 rounded-[14px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center mx-auto">
              <mat-icon class="!text-[24px] !w-6 !h-6">chat_bubble_outline</mat-icon>
            </div>
            <div class="space-y-1.5">
              <h2 class="text-[18px] font-bold text-[#111113]">
                In-app booking chat is not enabled
              </h2>
              <p class="text-[14px] text-[#5E5E64] max-w-md mx-auto leading-relaxed">
                Live customer-to-provider messaging is awaiting backend chat endpoint support. No simulated messages are sent here.
              </p>
            </div>

            @if (activeRiderLink(); as rider) {
              <div class="p-4 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-left space-y-2 max-w-md mx-auto">
                <p class="text-[12px] font-semibold text-[#8A5E00] uppercase tracking-wider">
                  Assigned rider contact
                </p>
                <p class="text-[14px] font-semibold text-[#111113]">
                  {{ rider.name }}
                </p>
                @if (rider.phone && rider.phoneAuthorized) {
                  <a
                    [href]="'tel:' + rider.phone"
                    class="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#16834A] hover:underline"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">call</mat-icon>
                    <span>Call rider ({{ rider.phone }})</span>
                  </a>
                } @else {
                  <p class="text-[12px] text-[#5E5E64]">
                    Direct rider chat and calling are not authorized for this leg.
                  </p>
                }
              </div>
            }

            <div class="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <a
                [routerLink]="['/bookings', bk.id]"
                class="h-11 px-4 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold inline-flex items-center"
              >
                Back to booking
              </a>
              @if (bk.pickupDeliveryIncluded && bk.status !== 'cancelled') {
                <a
                  [routerLink]="['/bookings', bk.id, 'track']"
                  class="h-11 px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[14px] font-semibold inline-flex items-center"
                >
                  Track rider
                </a>
              }
              <a
                routerLink="/profile/support"
                [queryParams]="{bookingRef: bk.reference}"
                class="h-11 px-4 rounded-[12px] border border-[#E6E6DF] bg-white text-[#111113] text-[14px] font-semibold inline-flex items-center"
              >
                Open dispute / support
              </a>
            </div>
          </section>
        </main>
      } @else {
        <div class="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-3">
          <p class="text-[16px] font-semibold text-[#111113]">Booking not found.</p>
          <a
            routerLink="/bookings"
            class="h-11 px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold inline-flex items-center"
          >
            Back to bookings
          </a>
        </div>
      }
    </div>
  `,
})
export class BookingChatPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly logistics = inject(LogisticsTrackingService);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });
  readonly activeRiderLink = computed(() => {
    const bk = this.booking();
    if (!bk) return null;
    const ret = this.logistics.getLeg(bk.id, 'provider_to_customer');
    if (ret?.rider) return ret.rider;
    const pickup = this.logistics.getLeg(bk.id, 'customer_to_provider');
    return pickup?.rider ?? null;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.bookingId.set(p.get('bookingId') ?? '');
    });
  }

  ngOnInit(): void {
    const id = this.bookingId();
    if (id && !this.booking() && this.store.customerApi.hasLiveSession()) {
      void this.store.refreshBookingFromBackend(id);
    }
  }
}
