import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {LogisticsQuoteOption} from '../../core/customer-api.models';
import {CustomerApiService, formatApiErrorMessage} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

interface CheckoutLineItemView {
  key: string;
  name: string;
  operation?: string;
  notes?: string;
  quantity: number;
  unitPriceNgn: number | null;
  lineTotalNgn: number | null;
}

@Component({
  selector: 'app-checkout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-28">
      <app-vokko-header title="Checkout" [backRoute]="'/bookings/' + bookingId()" />

      @if (booking(); as bk) {
        <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
          <!-- Backend-Authoritative Booking & Branch Summary -->
          <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[12px] font-semibold text-[#5E5E64] tabular-nums">
                Booking ref: {{ bk.reference }}
              </p>
              <span class="px-2.5 py-0.5 rounded-lg bg-[#FEF6D8] text-[#8A5E00] text-[11px] font-bold capitalize">
                {{ (bk.backendPaymentStatus || bk.paymentStatus).replaceAll('_', ' ') }}
              </span>
            </div>
            <h2 class="text-[18px] font-bold text-[#111113]">{{ bk.serviceName }}</h2>
            <div class="space-y-1 text-[13px] text-[#5E5E64]">
              <p>
                <span class="font-semibold text-[#111113]">Provider:</span>
                {{ provider()?.name || 'Matched provider' }}
              </p>
              <p>
                <span class="font-semibold text-[#111113]">Branch:</span>
                {{ branchSummary() }}
              </p>
              <p class="tabular-nums">
                <span class="font-semibold text-[#111113]">Schedule:</span>
                {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
              </p>
              <p>
                <span class="font-semibold text-[#111113]">Fulfilment:</span>
                {{ bk.pickupDeliveryIncluded ? 'Provider Pickup & Delivery' : 'Self Drop-off & Collection' }}
              </p>
            </div>
          </section>

          <!-- Expandable Itemized Products & Quantities -->
          <section class="bg-white border border-[#E6E6DF] rounded-[18px] overflow-hidden">
            <button
              type="button"
              (click)="itemsExpanded.set(!itemsExpanded())"
              [attr.aria-expanded]="itemsExpanded()"
              class="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAF7] transition-colors"
            >
              <div>
                <h3 class="text-[15px] font-bold text-[#111113]">
                  Itemized products ({{ totalItemQuantity() }})
                </h3>
                <p class="text-[12px] text-[#5E5E64]">
                  {{ itemsExpanded() ? 'Hide item breakdown' : 'Tap to review selected products, quantities & unit prices' }}
                </p>
              </div>
              <mat-icon class="text-[#5E5E64]">
                {{ itemsExpanded() ? 'expand_less' : 'expand_more' }}
              </mat-icon>
            </button>

            @if (itemsExpanded()) {
              <div class="px-5 pb-4 pt-2 border-t border-[#E6E6DF] space-y-2.5">
                @if (itemizedLines().length > 0) {
                  @for (line of itemizedLines(); track line.key) {
                    <div class="flex items-start justify-between gap-3 text-[13px]">
                      <div class="min-w-0">
                        <p class="font-semibold text-[#111113]">
                          {{ line.name }}
                          <span class="text-[#5E5E64] font-bold tabular-nums">×{{ line.quantity }}</span>
                        </p>
                        @if (line.operation) {
                          <p class="text-[11px] text-[#5E5E64] capitalize">{{ line.operation.replaceAll('_', ' ') }}</p>
                        }
                        @if (line.notes) {
                          <p class="text-[11px] text-[#5E5E64]">Note: {{ line.notes }}</p>
                        }
                      </div>
                      <span class="font-semibold text-[#111113] tabular-nums shrink-0">
                        @if (line.lineTotalNgn !== null) {
                          {{ store.formatNgn(line.lineTotalNgn) }}
                        } @else if (line.unitPriceNgn !== null) {
                          {{ store.formatNgn(line.unitPriceNgn) }} / unit
                        } @else {
                          Included in quote
                        }
                      </span>
                    </div>
                  }
                } @else {
                  <p class="text-[12px] text-[#5E5E64]">
                    Item details are managed on your confirmed booking ({{ bk.reference }}).
                  </p>
                }
              </div>
            }
          </section>

          <!-- Authoritative Backend Logistics Quotes (only callable after booking exists) -->
          @if (bk.pickupDeliveryIncluded && bk.backendBookingId) {
            <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-[15px] font-bold text-[#111113]">Logistics quotes</h3>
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
                  No active delivery quotes returned by the logistics service yet.
                </p>
              }
            </section>
          }

          <!-- Authoritative Fee Breakdown (no client-side total calculation) -->
          <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-3">
            <h3 class="text-[15px] font-bold text-[#111113]">Backend payment breakdown</h3>
            <div class="space-y-2.5 text-[14px]">
              <div class="flex justify-between gap-2">
                <span class="text-[#5E5E64]">Provider service price</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  @if (bk.agreedPriceKobo !== undefined || bk.agreedPrice > 0) {
                    {{ store.formatNgn(bk.agreedPriceKobo !== undefined ? Math.round(bk.agreedPriceKobo / 100) : bk.agreedPrice) }}
                  } @else {
                    Pending backend quote
                  }
                </span>
              </div>

              <div class="flex justify-between gap-2">
                <span class="text-[#5E5E64]">Platform charge</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  @if (bk.platformFeeKobo !== undefined) {
                    {{ store.formatNgn(Math.round(bk.platformFeeKobo / 100)) }}
                  } @else {
                    Confirmed by server
                  }
                </span>
              </div>

              @if (bk.pickupDeliveryIncluded) {
                @if (bk.pickupFeeKobo !== undefined || bk.returnFeeKobo !== undefined) {
                  <div class="flex justify-between gap-2">
                    <span class="text-[#5E5E64]">Pickup charge</span>
                    <span class="font-semibold text-[#111113] tabular-nums">
                      {{ bk.pickupFeeKobo !== undefined ? store.formatNgn(Math.round(bk.pickupFeeKobo / 100)) : 'Pending quote' }}
                    </span>
                  </div>
                  <div class="flex justify-between gap-2">
                    <span class="text-[#5E5E64]">Return delivery charge</span>
                    <span class="font-semibold text-[#111113] tabular-nums">
                      {{ bk.returnFeeKobo !== undefined ? store.formatNgn(Math.round(bk.returnFeeKobo / 100)) : 'Pending quote' }}
                    </span>
                  </div>
                } @else {
                  <div class="flex justify-between gap-2">
                    <span class="text-[#5E5E64]">Pickup &amp; return logistics charge</span>
                    <span class="font-semibold text-[#111113] tabular-nums">
                      @if (bk.deliveryFeeKobo !== undefined && bk.deliveryFeeKobo > 0) {
                        {{ store.formatNgn(Math.round(bk.deliveryFeeKobo / 100)) }}
                      } @else if (quotes().length > 0) {
                        {{ store.formatNgn(Math.round(quotes()[0].deliveryFeeKobo / 100)) }} (quote)
                      } @else {
                        Pending backend quote
                      }
                    </span>
                  </div>
                }
              }

              <div class="pt-3 border-t border-[#E6E6DF] flex justify-between items-center gap-2">
                <span class="text-[16px] font-bold text-[#111113]">Total payable</span>
                <span class="text-[20px] font-extrabold text-[#8A5E00] tabular-nums text-right">
                  @if (authoritativeTotal() !== null) {
                    {{ store.formatNgn(authoritativeTotal()!) }}
                  } @else {
                    Confirmed by server at Kora checkout
                  }
                </span>
              </div>
            </div>
          </section>

          <!-- Available Payment Methods -->
          <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 space-y-3">
            <h3 class="text-[15px] font-bold text-[#111113]">Payment method</h3>
            <div class="p-3.5 rounded-[14px] border border-[#F5B800] bg-[#FEF6D8]/55 flex items-start gap-3">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] shrink-0 mt-0.5">credit_card</mat-icon>
              <div class="text-[13px] space-y-0.5">
                <p class="font-bold text-[#111113]">Kora Pay (Card · Bank Transfer · USSD)</p>
                <p class="text-[12px] text-[#5E5E64]">
                  Hosted checkout initialized and verified exclusively by the Vokko server. Duplicate taps are guarded with an idempotency key.
                </p>
              </div>
            </div>
            @if (store.walletStatus() === 'ready') {
              <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-between gap-2 text-[12px]">
                <span class="text-[#5E5E64]">blimi Wallet available balance</span>
                <span class="font-bold text-[#111113] tabular-nums">
                  {{ store.formatNgn(store.walletAvailableBalance()) }}
                </span>
              </div>
            }
          </section>

          @if (payError()) {
            <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[13px] font-semibold text-[#D64545]">
              {{ payError() }}
            </div>
          }

          <!-- Pending Payment Verification Banner (prevents duplicate charges) -->
          @if (activePendingRef(); as ref) {
            <div class="bg-[#FFF5DF] border border-[#EED9A5] rounded-[16px] p-4 space-y-2.5">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-[12px] font-bold text-[#6E4900]">Unresolved payment detected</p>
                  <p class="text-[13px] font-bold text-[#111113] truncate tabular-nums">Ref: {{ ref }}</p>
                  <p class="text-[12px] text-[#6E4900] mt-0.5">
                    Verify this payment status with the server before initiating another attempt.
                  </p>
                </div>
                <a
                  [routerLink]="['/checkout', bk.id, 'result']"
                  [queryParams]="{ref}"
                  class="min-h-[40px] px-3.5 rounded-[10px] bg-[#F5B800] text-black text-[12px] font-bold inline-flex items-center shrink-0"
                >
                  Verify payment
                </a>
              </div>
            </div>
          }
        </main>

        <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3.5 pb-safe">
          <div class="max-w-xl mx-auto">
            @if (hasUnresolvedPending()) {
              <a
                [routerLink]="['/checkout', bk.id, 'result']"
                [queryParams]="{ref: activePendingRef()}"
                class="w-full h-[52px] rounded-[14px] bg-[#111113] hover:bg-black text-white text-[15px] font-semibold flex items-center justify-center transition-colors"
              >
                Verify pending payment status
              </a>
            } @else {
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
                } @else if (authoritativeTotal() !== null) {
                  Pay {{ store.formatNgn(authoritativeTotal()!) }} with Kora Pay
                } @else {
                  Proceed to Kora Pay
                }
              </button>
            }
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
  readonly itemsExpanded = signal(false);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly authoritativeTotal = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getBackendCheckoutTotal(bk) : null;
  });

  readonly branchSummary = computed(() => {
    const bk = this.booking();
    const prov = this.provider();
    const parts = [
      bk?.branchName,
      bk?.branchAddress,
      !bk?.branchAddress ? prov?.facilityAddress?.street : undefined,
      !bk?.branchName ? prov?.facilityAddress?.area : undefined,
    ].filter((v): v is string => Boolean(v && v.trim()));
    return parts.length > 0 ? parts.join(' · ') : 'Confirmed provider branch';
  });

  readonly pendingTracker = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getPendingPaymentForBooking(bk.id) : undefined;
  });

  readonly activePendingRef = computed(() => {
    const fromQuery = this.existingRef().trim();
    const tracker = this.pendingTracker();
    if (tracker && (tracker.status === 'initiated' || tracker.status === 'pending')) {
      return tracker.reference;
    }
    return fromQuery || '';
  });

  readonly hasUnresolvedPending = computed(() => {
    const bk = this.booking();
    if (!bk || bk.paymentStatus === 'paid') return false;
    const tracker = this.pendingTracker();
    if (tracker) {
      return tracker.status === 'initiated' || tracker.status === 'pending';
    }
    return Boolean(this.existingRef().trim());
  });

  readonly itemizedLines = computed<CheckoutLineItemView[]>(() => {
    const bk = this.booking();
    if (!bk) return [];
    if (Array.isArray(bk.backendItems) && bk.backendItems.length > 0) {
      return bk.backendItems.map((item, idx) => {
        const qty = Number(item['quantity'] ?? 1);
        const unitKobo =
          typeof item['unit_price_kobo'] === 'number'
            ? item['unit_price_kobo']
            : typeof item['unitPriceKobo'] === 'number'
              ? item['unitPriceKobo']
              : null;
        const lineKobo =
          typeof item['line_total_kobo'] === 'number'
            ? item['line_total_kobo']
            : typeof item['lineTotalKobo'] === 'number'
              ? item['lineTotalKobo']
              : null;
        return {
          key: String(item['id'] ?? item['product_id'] ?? idx),
          name: String(item['product_name'] ?? item['productName'] ?? bk.serviceName),
          operation:
            typeof item['service_operation'] === 'string'
              ? item['service_operation']
              : typeof item['serviceOperation'] === 'string'
                ? item['serviceOperation']
                : undefined,
          notes:
            typeof item['notes'] === 'string' && item['notes'].trim() ? item['notes'].trim() : undefined,
          quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
          unitPriceNgn: unitKobo !== null ? Math.round(unitKobo / 100) : null,
          lineTotalNgn: lineKobo !== null ? Math.round(lineKobo / 100) : null,
        };
      });
    }
    const req = bk.requestId ? this.store.getRequest(bk.requestId) : undefined;
    const offer = bk.offerId ? this.store.getOffer(bk.offerId) : undefined;
    if (offer?.lineItems && offer.lineItems.length > 0) {
      return offer.lineItems.map((line, idx) => ({
        key: `${line.productId}-${idx}`,
        name: line.productName,
        operation: line.serviceOperation,
        quantity: line.quantity,
        unitPriceNgn: Math.round(line.unitPriceKobo / 100),
        lineTotalNgn: Math.round(line.lineTotalKobo / 100),
      }));
    }
    if (req?.selectedItems && req.selectedItems.length > 0) {
      return req.selectedItems.map((item, idx) => ({
        key: `${item.serviceId}-${idx}`,
        name: item.productName,
        operation: item.serviceOperation,
        notes: item.notes,
        quantity: item.quantity,
        unitPriceNgn: null,
        lineTotalNgn: null,
      }));
    }
    return [];
  });

  readonly totalItemQuantity = computed(() =>
    this.itemizedLines().reduce((sum, item) => sum + item.quantity, 0) || 1,
  );

  ngOnInit(): void {
    const id = this.bookingId();
    if (id && this.api.hasLiveSession()) {
      void this.store.refreshBookingFromBackend(id).then((bk) => {
        if (bk?.pickupDeliveryIncluded && bk.backendBookingId) {
          void this.loadLogisticsQuotes(bk.backendBookingId);
        }
      });
      void this.store.syncPaymentsFromBackend();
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
    if (!bk || this.paying() || this.hasUnresolvedPending()) return;

    this.paying.set(true);
    this.payError.set(null);
    try {
      const tracker = this.pendingTracker();
      const canForceNew = tracker?.status === 'failed' || tracker?.status === 'cancelled';
      const res = await this.store.initializeBookingPaymentWithKora(
        bk.backendBookingId ?? bk.id,
        undefined,
        canForceNew,
      );
      if (!res.ok) {
        if (res.existingPendingReference) {
          this.existingRef.set(res.existingPendingReference);
        }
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
      this.payError.set(
        'Payment was initialized, but no Kora Pay checkout URL or reference was returned by the server.',
      );
    } finally {
      this.paying.set(false);
    }
  }
}
