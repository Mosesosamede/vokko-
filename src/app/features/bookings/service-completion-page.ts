import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-service-completion-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ReactiveFormsModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <app-vokko-header
        [title]="isCompleted() ? 'Booking completed' : 'Confirm delivery'"
        [subtitle]="booking()?.reference ?? ''"
        [backRoute]="'/bookings/' + bookingId()"
      />

      @if (booking(); as bk) {
        <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
          <!-- Status Banner -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#5E5E64]">
                  {{ bk.reference }} · {{ provider()?.name ?? 'Provider' }}
                </p>
                <h2 class="text-[19px] font-bold text-[#111113] mt-0.5">
                  {{ bk.serviceName }}
                </h2>
              </div>
              <span
                class="px-3 py-1 rounded-[10px] text-[12px] font-bold capitalize shrink-0"
                [class]="
                  isCompleted()
                    ? 'bg-[#EAF7EE] text-[#16834A]'
                    : 'bg-[#FEF6D8] text-[#8A5E00]'
                "
              >
                {{ (bk.backendStatus || bk.status).replaceAll('_', ' ') }}
              </span>
            </div>

            @if (isCompleted()) {
              <div class="rounded-[12px] bg-[#EAF7EE] border border-[#BDE5C8] p-3.5 flex items-start gap-2.5">
                <mat-icon class="!text-[20px] !w-5 !h-5 text-[#16834A] shrink-0 mt-0.5">
                  verified
                </mat-icon>
                <div class="space-y-1 text-[13px]">
                  <p class="font-bold text-[#111113]">Delivery confirmed &amp; booking completed</p>
                  @if (bk.deliveryConfirmedAt; as confirmedAt) {
                    <p class="text-[#47474D]">
                      Confirmed on {{ formatTimestamp(confirmedAt) }}
                    </p>
                  }
                  @if (bk.payoutHoldUntil; as holdUntil) {
                    <p class="text-[12px] text-[#47474D]">
                      Escrow payout hold window until {{ formatTimestamp(holdUntil) }}
                    </p>
                  }
                  @if (bk.deliveryTransactionRef; as txRef) {
                    <p class="text-[12px] text-[#47474D] tabular-nums">
                      Settlement ref: {{ txRef }}
                    </p>
                  }
                </div>
              </div>
            } @else {
              <p class="text-[13px] text-[#5E5E64]">
                Confirm delivery only after receiving and checking your items. Your confirmation triggers final completion on the server.
              </p>
            }
          </section>

          <!-- Delivery & Return Address Details -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3 text-[13px]">
            <h3 class="text-[15px] font-semibold text-[#111113]">Delivery summary</h3>
            <div class="space-y-2.5">
              @if (bk.branchName || bk.branchAddress) {
                <div class="flex items-start gap-2.5">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#111113] mt-0.5 shrink-0">
                    storefront
                  </mat-icon>
                  <div>
                    <p class="text-[11px] font-semibold text-[#5E5E64]">Provider branch</p>
                    <p class="font-semibold text-[#111113]">
                      {{ bk.branchName || provider()?.name || 'Provider branch' }}
                    </p>
                    @if (bk.branchAddress) {
                      <p class="text-[12px] text-[#5E5E64]">{{ bk.branchAddress }}</p>
                    }
                  </div>
                </div>
              }
              <div class="flex items-start gap-2.5">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00] mt-0.5 shrink-0">
                  home_pin
                </mat-icon>
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">
                    {{ bk.pickupDeliveryIncluded ? 'Return delivery destination' : 'Service address' }}
                  </p>
                  <p class="font-semibold text-[#111113]">{{ returnAddressText() }}</p>
                  @if (bk.deliveryRecipient; as rec) {
                    <p class="text-[12px] text-[#5E5E64] mt-0.5">
                      Recipient: {{ rec.fullName }} · {{ rec.phone }}
                    </p>
                  }
                </div>
              </div>
            </div>
          </section>

          <!-- Itemized Services -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
            <h3 class="text-[15px] font-semibold text-[#111113]">Itemized services</h3>
            @if (itemRows().length > 0) {
              <div class="space-y-2.5 text-[13px]">
                @for (item of itemRows(); track $index) {
                  <div class="flex items-start justify-between gap-3 pt-2 first:pt-0 border-t first:border-t-0 border-[#E6E6DF]">
                    <div>
                      <p class="font-semibold text-[#111113]">
                        {{ item.name }}
                        <span class="text-[#5E5E64] font-normal">× {{ item.quantity }}</span>
                      </p>
                      @if (item.operation) {
                        <p class="text-[12px] text-[#5E5E64] capitalize">{{ item.operation }}</p>
                      }
                    </div>
                    @if (item.amountNgn !== null) {
                      <span class="font-semibold text-[#111113] tabular-nums shrink-0">
                        {{ store.formatNgn(item.amountNgn) }}
                      </span>
                    }
                  </div>
                }
              </div>
            } @else {
              <div class="flex items-center justify-between text-[13px]">
                <span class="font-semibold text-[#111113]">{{ bk.serviceName }}</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  {{ store.formatNgn(bk.agreedPrice) }}
                </span>
              </div>
            }
          </section>

          <!-- Authoritative Payment Breakdown -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-2.5 text-[14px]">
            <div class="flex items-center justify-between">
              <h3 class="text-[15px] font-semibold text-[#111113]">Payment summary</h3>
              <span
                class="text-[12px] font-bold capitalize"
                [class]="bk.paymentStatus === 'paid' ? 'text-[#16834A]' : 'text-[#8A5E00]'"
              >
                {{ bk.backendPaymentStatus || bk.paymentStatus }}
              </span>
            </div>

            <div class="flex justify-between">
              <span class="text-[#5E5E64]">Service subtotal</span>
              <span class="font-semibold text-[#111113] tabular-nums">
                {{ store.formatNgn(bk.agreedPrice) }}
              </span>
            </div>
            @if (bk.pickupFeeKobo !== undefined || bk.returnFeeKobo !== undefined) {
              @if (bk.pickupFee > 0) {
                <div class="flex justify-between">
                  <span class="text-[#5E5E64]">Pickup logistics</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    {{ store.formatNgn(bk.pickupFee) }}
                  </span>
                </div>
              }
              @if (bk.deliveryFee > 0) {
                <div class="flex justify-between">
                  <span class="text-[#5E5E64]">Return delivery</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    {{ store.formatNgn(bk.deliveryFee) }}
                  </span>
                </div>
              }
            } @else if (bk.deliveryFeeKobo && bk.deliveryFeeKobo > 0) {
              <div class="flex justify-between">
                <span class="text-[#5E5E64]">Pickup &amp; delivery</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  {{ store.formatNgn(Math.round(bk.deliveryFeeKobo / 100)) }}
                </span>
              </div>
            }
            <div class="flex justify-between">
              <span class="text-[#5E5E64]">Platform fee</span>
              <span class="font-semibold text-[#111113] tabular-nums">
                {{ store.formatNgn(bk.platformFee) }}
              </span>
            </div>
            <div class="pt-2 border-t border-[#E6E6DF] flex justify-between text-[16px] font-bold">
              <span>Total</span>
              <span class="tabular-nums">{{ store.formatNgn(store.getBookingTotal(bk)) }}</span>
            </div>
          </section>

          <!-- Confirmation Form OR Post-Completion Actions -->
          @if (!isCompleted() && bk.status !== 'cancelled') {
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
              <h3 class="text-[15px] font-semibold text-[#111113]">Confirm receipt</h3>
              <input
                type="text"
                [formControl]="pinControl"
                aria-label="Delivery PIN"
                placeholder="Optional delivery confirmation PIN"
                class="w-full h-11 px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113]"
              />
              <textarea
                rows="2"
                [formControl]="notesControl"
                aria-label="Delivery notes"
                placeholder="Optional condition notes (e.g. All 4 garments returned cleanly)"
                class="w-full p-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113] resize-none"
              ></textarea>

              @if (errorMsg()) {
                <div
                  role="alert"
                  class="rounded-[12px] bg-[#FDECEC] border border-[#F5C2C2] p-3 text-[13px] text-[#9B1C1C]"
                >
                  {{ errorMsg() }}
                </div>
              }

              <button
                type="button"
                [disabled]="submitting()"
                (click)="confirmCompletion()"
                class="w-full h-[54px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-50 text-black text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">check_circle</mat-icon>
                <span>
                  {{ submitting() ? 'Confirming with server...' : 'Confirm delivery & complete booking' }}
                </span>
              </button>

              @if (bk.pickupDeliveryIncluded) {
                <a
                  [routerLink]="['/bookings', bk.id, 'track']"
                  class="w-full h-[44px] rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">two_wheeler</mat-icon>
                  <span>Track return rider</span>
                </a>
              }
            </section>
          } @else if (isCompleted()) {
            @if (existingReview(); as rev) {
              <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-2">
                <div class="flex items-center justify-between">
                  <p class="text-[14px] font-bold text-[#111113]">Your review</p>
                  <span class="inline-flex items-center gap-1 text-[13px] font-bold text-[#8A5E00] tabular-nums">
                    <mat-icon class="!text-[16px] !w-4 !h-4 text-[#F5B800]">star</mat-icon>
                    {{ rev.rating.toFixed(1) }}
                  </span>
                </div>
                <p class="text-[13px] text-[#47474D] leading-relaxed">{{ rev.comment }}</p>
              </section>
            } @else if (!bk.reviewed) {
              <a
                [routerLink]="['/bookings', bk.id, 'review']"
                class="w-full h-[54px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">star</mat-icon>
                <span>Rate &amp; review your experience</span>
              </a>
            }

            <a
              [routerLink]="['/bookings', bk.id]"
              class="w-full h-[48px] rounded-[14px] bg-white border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold flex items-center justify-center"
            >
              Back to booking details
            </a>
          }
        </main>
      } @else {
        <main class="max-w-xl mx-auto px-5 py-10 text-center space-y-3">
          <p class="text-[15px] font-semibold text-[#111113]">Booking not found</p>
          <a
            routerLink="/bookings"
            class="inline-flex h-[44px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold items-center"
          >
            Back to bookings
          </a>
        </main>
      }
    </div>
  `,
})
export class ServiceCompletionPage implements OnInit, OnDestroy {
  readonly Math = Math;
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private routeSub: Subscription | null = null;

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly pinControl = new FormControl('');
  readonly notesControl = new FormControl('');
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);

  readonly isCompleted = computed(() => {
    const bk = this.booking();
    if (!bk) return false;
    const raw = (bk.backendStatus ?? '').toLowerCase();
    return bk.status === 'completed' || raw === 'completed' || raw === 'delivered';
  });

  readonly existingReview = computed(() => this.store.getReviewForBooking(this.booking()));

  readonly returnAddressText = computed(() => {
    const bk = this.booking();
    const addr = bk?.deliveryAddress ?? bk?.address;
    if (!addr) return 'Confirmed address';
    return (
      addr.formattedAddress ||
      [addr.street, addr.area, addr.city].filter(Boolean).join(', ') ||
      'Confirmed address'
    );
  });

  readonly itemRows = computed(() => {
    const rows = this.booking()?.backendItems ?? [];
    return rows.map((row) => {
      const name = String(row['product_name'] ?? row['name'] ?? row['title'] ?? 'Service item');
      const quantity = Number(row['quantity'] ?? 1) || 1;
      const operation =
        typeof row['service_operation'] === 'string'
          ? row['service_operation'].replaceAll('_', ' ')
          : typeof row['operation'] === 'string'
            ? row['operation'].replaceAll('_', ' ')
            : undefined;
      const totalKobo =
        typeof row['total_price_kobo'] === 'number'
          ? row['total_price_kobo']
          : typeof row['subtotal_kobo'] === 'number'
            ? row['subtotal_kobo']
            : typeof row['unit_price_kobo'] === 'number'
              ? row['unit_price_kobo'] * quantity
              : null;
      return {
        name,
        quantity,
        operation,
        amountNgn: totalKobo !== null ? Math.round(totalKobo / 100) : null,
      };
    });
  });

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const nextId = params.get('bookingId') ?? '';
      if (nextId && nextId !== this.bookingId()) {
        this.bookingId.set(nextId);
        this.errorMsg.set(null);
        void this.loadState(nextId);
      }
    });
    const id = this.bookingId();
    if (id) {
      void this.loadState(id);
    }
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.routeSub = null;
  }

  formatTimestamp(raw: string): string {
    const ms = Date.parse(raw);
    if (!Number.isFinite(ms)) return raw;
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private async loadState(id: string): Promise<void> {
    if (!this.store.customerApi.hasLiveSession()) return;
    await Promise.allSettled([
      this.store.refreshBookingFromBackend(id),
      this.store.refreshReviewsFromBackend(),
    ]);
  }

  async confirmCompletion(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.submitting() || this.isCompleted()) return;
    this.submitting.set(true);
    this.errorMsg.set(null);
    try {
      const res = await this.store.confirmDeliveryWithBackend(id, {
        pin: this.pinControl.value ?? undefined,
        notes: this.notesControl.value ?? undefined,
      });
      if (!res.ok) {
        this.errorMsg.set(res.error ?? 'Could not confirm delivery with server.');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
