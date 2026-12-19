import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {LogisticsQuoteOption} from '../../core/customer-api.models';
import {CustomerApiService, formatApiErrorMessage} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-checkout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-28">
      <app-vokko-header title="Checkout" [backRoute]="'/bookings/' + bookingId()" />

      @if (booking(); as bk) {
        <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
          <!-- Booking Summary -->
          <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[12px] font-semibold text-[#5E5E64] tabular-nums">{{ bk.reference }}</p>
              <span class="px-2.5 py-0.5 rounded-lg bg-[#FEF6D8] text-[#8A5E00] text-[11px] font-bold">
                {{ bk.backendPaymentStatus || bk.paymentStatus }}
              </span>
            </div>
            <h2 class="text-[18px] font-bold text-[#111113]">{{ bk.serviceName }}</h2>
            <p class="text-[13px] text-[#5E5E64]">
              {{ provider()?.name || 'Matched provider' }} · {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
            </p>
            <p class="text-[12px] text-[#5E5E64]">
              Fulfilment: {{ bk.pickupDeliveryIncluded ? 'Provider Pickup & Delivery' : 'Self Drop-off & Collection' }}
            </p>
          </section>

          <!-- Authoritative Backend Logistics Quotes (only callable after booking exists) -->
          @if (bk.pickupDeliveryIncluded && bk.backendBookingId) {
            <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-[15px] font-bold text-[#111113]">Delivery quotes</h3>
                <button
                  type="button"
                  [disabled]="loadingQuotes()"
                  (click)="loadLogisticsQuotes(bk.backendBookingId!)"
                  class="text-[12px] font-semibold text-[#8A5E00] hover:underline disabled:opacity-50"
                >
                  {{ loadingQuotes() ? 'Loading...' : 'Refresh quotes' }}
                </button>
              </div>

              @if (quoteError()) {
                <p class="text-[12px] text-[#5E5E64] bg-[#FAFAF7] border border-[#E6E6DF] rounded-[12px] p-3">
                  {{ quoteError() }}
                </p>
              } @else if (quotes().length > 0) {
                <div class="space-y-2">
                  @for (q of quotes(); track q.quoteId) {
                    <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-between gap-3">
                      <div>
                        <p class="text-[13px] font-bold text-[#111113]">{{ q.providerName }}</p>
                        <p class="text-[11px] text-[#5E5E64]">{{ q.serviceLevel }}</p>
                      </div>
                      <span class="text-[14px] font-extrabold text-[#111113] tabular-nums">
                        {{ store.formatNgn(Math.round(q.deliveryFeeKobo / 100)) }}
                      </span>
                    </div>
                  }
                </div>
              } @else if (!loadingQuotes()) {
                <p class="text-[12px] text-[#5E5E64]">
                  No active delivery quotes returned by the logistics provider yet.
                </p>
              }
            </section>
          }

          <!-- Authoritative Fee Breakdown -->
          <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-3">
            <h3 class="text-[15px] font-bold text-[#111113]">Payment breakdown</h3>
            <div class="space-y-2.5 text-[14px]">
              <div class="flex justify-between">
                <span class="text-[#5E5E64]">Provider service subtotal</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  {{ store.formatNgn(bk.agreedPrice) }}
                </span>
              </div>

              @if (bk.pickupDeliveryIncluded) {
                <div class="flex justify-between">
                  <span class="text-[#5E5E64]">Logistics / delivery fee</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    @if (bk.deliveryFeeKobo !== undefined && bk.deliveryFeeKobo > 0) {
                      {{ store.formatNgn(Math.round(bk.deliveryFeeKobo / 100)) }}
                    } @else if (bk.pickupFee + bk.deliveryFee > 0) {
                      {{ store.formatNgn(bk.pickupFee + bk.deliveryFee) }}
                    } @else {
                      Pending backend quote
                    }
                  </span>
                </div>
              }

              <div class="flex justify-between">
                <span class="text-[#5E5E64]">Vokko platform fee</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  @if (bk.platformFeeKobo !== undefined) {
                    {{ store.formatNgn(Math.round(bk.platformFeeKobo / 100)) }}
                  } @else {
                    Calculated by backend
                  }
                </span>
              </div>

              <div class="pt-3 border-t border-[#E6E6DF] flex justify-between items-center">
                <span class="text-[16px] font-bold text-[#111113]">Total payable</span>
                <span class="text-[22px] font-extrabold text-[#8A5E00] tabular-nums">
                  {{ store.formatNgn(totalPayable()) }}
                </span>
              </div>
            </div>
          </section>

          <!-- Secure Kora Pay Checkout Info -->
          <section class="bg-[#FEF6D8]/55 border border-[#FDE68A] rounded-[18px] p-4 flex items-start gap-3">
            <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] shrink-0 mt-0.5">verified_user</mat-icon>
            <div class="text-[12px] text-[#6E4900] space-y-1">
              <p class="font-bold">Protected Kora Pay checkout</p>
              <p>
                Payment amount and settlement status are initialized and verified exclusively by the Vokko backend. Duplicate taps are blocked with an idempotency key.
              </p>
            </div>
          </section>

          @if (payError()) {
            <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[13px] font-semibold text-[#D64545]">
              {{ payError() }}
            </div>
          }

          @if (existingRef()) {
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[12px] text-[#5E5E64]">Payment reference</p>
                <p class="text-[13px] font-bold text-[#111113] truncate tabular-nums">{{ existingRef() }}</p>
              </div>
              <a
                [routerLink]="['/checkout', bk.id, 'result']"
                [queryParams]="{ref: existingRef()}"
                class="min-h-[38px] px-3.5 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-bold inline-flex items-center shrink-0"
              >
                Verify status
              </a>
            </div>
          }
        </main>

        <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3.5 pb-safe">
          <div class="max-w-xl mx-auto">
            <button
              type="button"
              [disabled]="paying() || bk.paymentStatus === 'paid'"
              (click)="payWithKora()"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-60 text-black text-[15px] font-semibold transition-colors tabular-nums"
            >
              @if (bk.paymentStatus === 'paid') {
                Already paid
              } @else if (paying()) {
                Initializing Kora Pay...
              } @else {
                Pay {{ store.formatNgn(totalPayable()) }} with Kora Pay
              }
            </button>
          </div>
        </div>
      } @else {
        <main class="max-w-xl mx-auto px-5 py-12 text-center space-y-3">
          <p class="text-[14px] text-[#5E5E64]">Loading booking details...</p>
          <a routerLink="/bookings" class="inline-flex h-11 px-5 items-center rounded-[12px] bg-[#F5B800] text-black text-[13px] font-semibold">
            View bookings
          </a>
        </main>
      }
    </div>
  `,
})
export class CheckoutPage implements OnInit {
  readonly Math = Math;
  readonly store = inject(VokkoStore);
  private readonly api = inject(CustomerApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly existingRef = signal(this.route.snapshot.queryParamMap.get('ref') ?? '');
  readonly paying = signal(false);
  readonly payError = signal<string | null>(null);
  readonly loadingQuotes = signal(false);
  readonly quoteError = signal<string | null>(null);
  readonly quotes = signal<LogisticsQuoteOption[]>([]);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly totalPayable = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getBookingTotal(bk) : 0;
  });

  ngOnInit(): void {
    const id = this.bookingId();
    if (id && this.api.hasLiveSession()) {
      void this.store.refreshBookingFromBackend(id).then((bk) => {
        if (bk?.pickupDeliveryIncluded && bk.backendBookingId) {
          void this.loadLogisticsQuotes(bk.backendBookingId);
        }
      });
    }
  }

  async loadLogisticsQuotes(backendBookingId: string): Promise<void> {
    if (!this.api.hasLiveSession() || this.loadingQuotes()) return;
    this.loadingQuotes.set(true);
    this.quoteError.set(null);
    try {
      const res = await this.api.requestLogisticsQuotes({
        bookingId: backendBookingId,
        leg: 'customer_to_provider',
      });
      this.quotes.set(Array.isArray(res) ? res : []);
    } catch (err: unknown) {
      this.quoteError.set(formatApiErrorMessage(err, 'Delivery quote is not available yet.'));
    } finally {
      this.loadingQuotes.set(false);
    }
  }

  async payWithKora(): Promise<void> {
    const bk = this.booking();
    if (!bk || this.paying()) return;

    this.paying.set(true);
    this.payError.set(null);
    try {
      const res = await this.store.initializeBookingPaymentWithKora(bk.backendBookingId ?? bk.id);
      if (!res.ok) {
        this.payError.set(res.error ?? 'Could not initialize Kora Pay checkout.');
        return;
      }
      if (res.reference) {
        this.existingRef.set(res.reference);
      }
      if (res.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
        return;
      }
      if (res.reference) {
        await this.router.navigate(['/checkout', bk.id, 'result'], {
          queryParams: {ref: res.reference},
        });
        return;
      }
      this.payError.set('Payment was initialized, but no Kora Pay checkout URL or reference was returned by the server.');
    } finally {
      this.paying.set(false);
    }
  }
}
