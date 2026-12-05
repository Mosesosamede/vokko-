import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {DEFAULT_DELIVERY_FEE, DEFAULT_PICKUP_FEE, VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-checkout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-28">
      <app-vokko-header title="Checkout" [backRoute]="'/bookings/' + bookingId()" />

      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
            <!-- Booking Summary -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <p class="text-[12px] font-semibold text-[#75827C] tabular-nums">{{ bk.reference }}</p>
                @if (store.isLaundryCategory(bk.categoryId)) {
                  <span class="text-[12px] font-semibold text-[#087F5B]">
                    {{ bk.pickupDeliveryIncluded ? 'Pickup & delivery active' : 'Drop-off service' }}
                  </span>
                }
              </div>
              <h2 class="text-[18px] font-bold text-[#17211D]">{{ bk.serviceName }}</h2>
              <p class="text-[14px] text-[#75827C]">
                {{ prov.name }} · {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
              </p>
            </section>

            <!-- Laundry Pickup & Delivery Selector -->
            @if (store.isLaundryCategory(bk.categoryId)) {
              <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-start gap-2.5">
                    <mat-icon class="text-[#087F5B] mt-0.5">local_shipping</mat-icon>
                    <div>
                      <p class="text-[15px] font-semibold text-[#17211D]">Pickup & delivery</p>
                      <p class="text-[12px] text-[#75827C]">
                        Doorstep rider pickup ({{ store.formatNgn(defaultPickupFee) }}) and return delivery ({{ store.formatNgn(defaultDeliveryFee) }})
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    (click)="store.toggleBookingPickupDelivery(bk.id)"
                    [attr.aria-pressed]="bk.pickupDeliveryIncluded"
                    class="min-h-[40px] px-3.5 rounded-[12px] text-[13px] font-semibold shrink-0 transition-colors"
                    [class]="
                      bk.pickupDeliveryIncluded
                        ? 'bg-[#E6F4EF] text-[#087F5B] border border-[#087F5B]'
                        : 'bg-[#F8FAF9] text-[#17211D] border border-[#E8EEEB]'
                    "
                  >
                    {{ bk.pickupDeliveryIncluded ? 'Included' : 'Add (+₦2,000)' }}
                  </button>
                </div>
              </section>
            }

            <!-- Price Breakdown -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
              <h3 class="text-[15px] font-semibold text-[#17211D]">Fee & payment breakdown</h3>
              <div class="space-y-2.5 text-[14px]">
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Service fee</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(bk.agreedPrice) }}
                  </span>
                </div>

                @if (bk.pickupDeliveryIncluded || store.isLaundryCategory(bk.categoryId)) {
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Pickup fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">
                      {{ store.formatNgn(bk.pickupFee) }}
                    </span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Delivery fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">
                      {{ store.formatNgn(bk.deliveryFee) }}
                    </span>
                  </div>
                }

                <div class="flex justify-between">
                  <span class="text-[#75827C]">Platform charge (platform fee)</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(bk.platformFee) }}
                  </span>
                </div>

                <div class="flex justify-between items-start gap-3">
                  <div>
                    <span class="text-[#75827C]">No-show fee</span>
                    <p class="text-[11px] text-[#A0AAA5]">
                      {{ store.formatNgn(bk.noShowFee) }} applies if unavailable at scheduled arrival/pickup
                    </p>
                  </div>
                  <span
                    class="font-semibold tabular-nums shrink-0"
                    [class]="bk.noShowFeeApplied > 0 ? 'text-[#C78316]' : 'text-[#17211D]'"
                  >
                    {{ store.formatNgn(bk.noShowFeeApplied) }}
                  </span>
                </div>

                <div class="pt-3 border-t border-[#E8EEEB] flex justify-between items-center">
                  <span class="text-[16px] font-bold text-[#17211D]">Total payable</span>
                  <span class="text-[22px] font-extrabold text-[#087F5B] tabular-nums">
                    {{ store.formatNgn(totalPayable()) }}
                  </span>
                </div>
              </div>

              <button
                type="button"
                (click)="store.toggleBookingNoShowFee(bk.id)"
                class="w-full pt-3 mt-1 border-t border-[#E8EEEB] flex items-center justify-between text-[13px] text-[#75827C]"
              >
                <span>Include no-show fee settlement (+{{ store.formatNgn(bk.noShowFee) }})</span>
                <mat-icon [class]="bk.noShowFeeApplied > 0 ? 'text-[#087F5B]' : 'text-[#A0AAA5]'">
                  {{ bk.noShowFeeApplied > 0 ? 'check_box' : 'check_box_outline_blank' }}
                </mat-icon>
              </button>
            </section>

            <!-- Payment Method Selector -->
            <section class="space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-[15px] font-semibold text-[#17211D]">Select payment method</h3>
                <a routerLink="/payments/methods" class="text-[13px] font-semibold text-[#087F5B]">
                  Manage
                </a>
              </div>

              <div class="space-y-2.5">
                @for (pm of store.paymentMethods(); track pm.id) {
                  <button
                    type="button"
                    (click)="selectedMethodId.set(pm.id)"
                    class="w-full text-left p-4 rounded-[16px] border flex items-center justify-between gap-3 transition-all"
                    [class]="
                      selectedMethodId() === pm.id
                        ? 'bg-[#E6F4EF] border-[1.5px] border-[#087F5B]'
                        : 'bg-white border-[#E8EEEB]'
                    "
                  >
                    <div class="flex items-center gap-3">
                      <mat-icon class="text-[#087F5B]">
                        {{ pm.type === 'card' ? 'credit_card' : 'account_balance' }}
                      </mat-icon>
                      <div>
                        <p class="text-[14px] font-semibold text-[#17211D]">
                          {{ pm.brand }} •••• {{ pm.last4 }}
                        </p>
                        <p class="text-[12px] text-[#75827C]">{{ pm.expiryOrBank }}</p>
                      </div>
                    </div>
                    <mat-icon [class]="selectedMethodId() === pm.id ? 'text-[#087F5B]' : 'text-[#DCE8E2]'">
                      {{ selectedMethodId() === pm.id ? 'radio_button_checked' : 'radio_button_unchecked' }}
                    </mat-icon>
                  </button>
                }
              </div>
            </section>

            <!-- Outcome preview toggle for testing failure state -->
            <button
              type="button"
              (click)="simulateFailure.set(!simulateFailure())"
              class="w-full p-3.5 rounded-[14px] bg-white border border-[#E8EEEB] flex items-center justify-between text-[13px] text-[#75827C]"
            >
              <span>Test declined card / payment failure state</span>
              <mat-icon [class]="simulateFailure() ? 'text-[#D64545]' : 'text-[#A0AAA5]'">
                {{ simulateFailure() ? 'check_box' : 'check_box_outline_blank' }}
              </mat-icon>
            </button>
          </main>

          <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EEEB] px-5 py-3.5 pb-safe">
            <div class="max-w-xl mx-auto">
              <button
                type="button"
                (click)="payNow()"
                class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors tabular-nums"
              >
                Pay {{ store.formatNgn(totalPayable()) }}
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class CheckoutPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly defaultPickupFee = DEFAULT_PICKUP_FEE;
  readonly defaultDeliveryFee = DEFAULT_DELIVERY_FEE;

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly selectedMethodId = signal(
    this.store.paymentMethods().find((m) => m.isDefault)?.id ??
      this.store.paymentMethods()[0]?.id ??
      'wallet',
  );
  readonly simulateFailure = signal(false);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly totalPayable = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getBookingTotal(bk) : 0;
  });

  payNow(): void {
    const res = this.store.processCheckout(
      this.bookingId(),
      this.selectedMethodId(),
      this.simulateFailure(),
    );
    this.router.navigate(['/checkout', this.bookingId(), 'result'], {
      queryParams: {
        status: res.success ? 'success' : 'failed',
        ref: res.transaction.reference,
      },
    });
  }
}
