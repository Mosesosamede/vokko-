import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {getVariationBreakdown} from '../../core/catalogue-variations';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {DeliveryRecipient, SelectedOrderItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-order-summary-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ReactiveFormsModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-32">
      <app-vokko-header
        title="Order summary"
        [subtitle]="request()?.reference ?? ''"
        [backRoute]="'/requests/' + requestId() + '/offers/' + offerId()"
      />

      @if (offer(); as off) {
        @if (provider(); as prov) {
          @if (request(); as req) {
            @if (amounts(); as amt) {
              <main class="max-w-2xl mx-auto px-5 py-6 space-y-5">
                <!-- Selected Provider & Service -->
                <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4 shadow-[0_3px_14px_rgba(17,17,19,0.03)]">
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <div
                        class="w-12 h-12 rounded-[13px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[15px] text-[#8A5E00] shrink-0"
                        [style.background-color]="prov.brandTint"
                      >
                        {{ prov.initials }}
                      </div>
                      <div class="min-w-0">
                        <p class="text-[12px] font-semibold text-[#5E5E64]">Selected provider</p>
                        <div class="flex items-center gap-1.5">
                          <h2 class="text-[17px] font-bold text-[#111113] truncate">{{ prov.name }}</h2>
                          @if (prov.verified) {
                            <mat-icon class="!text-[16px] !w-4 !h-4 text-[#8A5E00] shrink-0">verified</mat-icon>
                          }
                        </div>
                      </div>
                    </div>
                    <span class="text-[13px] font-semibold text-[#8A5E00] shrink-0 tabular-nums">
                      ★ {{ prov.rating.toFixed(1) }}
                    </span>
                  </div>

                  <div class="h-px bg-[#E6E6DF]"></div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[14px]">
                    <div>
                      <p class="text-[12px] font-semibold text-[#5E5E64]">Requested service</p>
                      <p class="font-semibold text-[#111113] mt-0.5">{{ req.serviceName }}</p>
                      <p class="text-[12px] text-[#5E5E64] mt-0.5 tabular-nums">
                        {{ req.scheduledDate }} · {{ req.scheduledSlot }}
                        @if (req.bookingMode === 'instant') {
                          <span class="text-[#C78316] font-semibold"> · Priority</span>
                        }
                      </p>
                    </div>
                    <div>
                      <p class="text-[12px] font-semibold text-[#5E5E64]">
                        {{ amt.pickupDeliveryIncluded ? 'Pickup & return location' : 'Service location' }}
                      </p>
                      <p class="font-semibold text-[#111113] mt-0.5">{{ req.address.label }} · {{ req.address.area }}</p>
                      <p class="text-[12px] text-[#5E5E64] truncate mt-0.5">{{ req.address.street }}</p>
                    </div>
                  </div>
                  @if (req.selectedItems && req.selectedItems.length > 0) {
                    <div class="pt-3 border-t border-[#E6E6DF] space-y-1.5">
                      <p class="text-[12px] font-semibold text-[#5E5E64]">
                        Items ({{ req.totalItemCount ?? req.selectedItems.length }})
                      </p>
                      <div class="flex flex-wrap gap-1.5">
                        @for (item of req.selectedItems; track item.serviceId) {
                          <span class="px-2.5 py-1 rounded-full bg-[#FAFAF7] border border-[#E6E6DF] text-[12px] font-semibold text-[#111113] tabular-nums">
                            @if (item.subcategoryName) {<span>{{ item.subcategoryName }} · </span>}{{ item.productName }} × {{ item.quantity }}@if (itemVariationText(item); as varText) {<span> ({{ varText }})</span>}
                          </span>
                        }
                      </div>
                    </div>
                  }
                </section>

                <!-- Optional Delivery Recipient (for pickup & return services) -->
                @if (amt.pickupDeliveryIncluded) {
                  <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
                    <div class="flex items-center justify-between gap-3">
                      <div>
                        <p class="text-[12px] font-semibold text-[#5E5E64]">Delivery recipient</p>
                        <p class="text-[15px] font-semibold text-[#111113] mt-0.5">
                          @if (activeRecipient(); as alt) {
                            {{ alt.fullName }} · {{ alt.phone }}
                          } @else {
                            {{ store.profile().fullName }} (You)
                          }
                        </p>
                      </div>
                      <button
                        type="button"
                        (click)="editingRecipient.set(!editingRecipient())"
                        class="min-h-[38px] px-3 rounded-[10px] border border-[#E4DFC8] text-[13px] font-semibold text-[#8A5E00]"
                      >
                        {{ editingRecipient() ? 'Done' : 'Change recipient' }}
                      </button>
                    </div>

                    @if (editingRecipient()) {
                      <form [formGroup]="recipientForm" (ngSubmit)="saveRecipient()" class="pt-3 border-t border-[#E6E6DF] space-y-3">
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label for="rec-name" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                              Recipient full name
                            </label>
                            <input
                              id="rec-name"
                              type="text"
                              formControlName="fullName"
                              placeholder="e.g. Chidi Okafor"
                              class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113] focus:border-[#F5B800] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label for="rec-phone" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                              Recipient phone number
                            </label>
                            <input
                              id="rec-phone"
                              type="tel"
                              formControlName="phone"
                              placeholder="e.g. +234 803 555 0199"
                              class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113] focus:border-[#F5B800] focus:outline-none"
                            />
                          </div>
                        </div>
                        <div class="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            (click)="clearRecipient()"
                            class="min-h-[38px] px-3 text-[13px] font-semibold text-[#5E5E64]"
                          >
                            Use my details
                          </button>
                          <button
                            type="submit"
                            class="min-h-[38px] px-4 rounded-[10px] bg-[#F5B800] text-black text-[13px] font-semibold"
                          >
                            Save recipient
                          </button>
                        </div>
                      </form>
                    }
                  </section>
                }

                <!-- Price Breakdown -->
                <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3 shadow-[0_3px_14px_rgba(17,17,19,0.03)]">
                  <h3 class="text-[16px] font-bold text-[#111113]">Price breakdown</h3>
                  <div class="space-y-2.5 text-[14px]">
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Agreed service price</span>
                      <span class="font-semibold text-[#111113] tabular-nums">{{ store.formatNgn(amt.agreedPrice) }}</span>
                    </div>
                    @if (amt.pickupDeliveryIncluded) {
                      <div class="flex justify-between">
                        <span class="text-[#5E5E64]">Pickup & delivery fee</span>
                        <span class="font-semibold text-[#111113] tabular-nums">
                          {{ store.formatNgn(amt.pickupFee + amt.deliveryFee) }}
                        </span>
                      </div>
                    }
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Platform fee</span>
                      <span class="font-semibold text-[#111113] tabular-nums">{{ store.formatNgn(amt.platformFee) }}</span>
                    </div>
                    <div class="pt-3 border-t border-[#E6E6DF] flex justify-between text-[17px] font-extrabold">
                      <span class="text-[#111113]">Total amount</span>
                      <span class="text-[#8A5E00] tabular-nums">{{ store.formatNgn(amt.totalAmount) }}</span>
                    </div>
                  </div>
                </section>

                <!-- Wallet Balance & Reservation Status -->
                <section
                  class="rounded-[20px] p-5 border space-y-3.5"
                  [class]="
                    hasSufficientBalance()
                      ? 'bg-[#FEF6D8]/55 border-[#FDE68A]'
                      : 'bg-[#FDECEC]/65 border-[#F5B7B7]'
                  "
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-start gap-3">
                      <div
                        class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                        [class]="
                          hasSufficientBalance()
                            ? 'bg-white text-[#8A5E00]'
                            : 'bg-white text-[#D64545]'
                        "
                      >
                        <mat-icon class="!text-[20px] !w-5 !h-5">account_balance_wallet</mat-icon>
                      </div>
                      <div>
                        <p class="text-[12px] font-semibold text-[#5E5E64]">blimi Wallet balance</p>
                        <p class="text-[20px] font-extrabold text-[#111113] tabular-nums">
                          {{ store.formatNgn(store.walletAvailableBalance()) }}
                        </p>
                      </div>
                    </div>
                    <div class="text-right">
                      <p class="text-[12px] font-semibold text-[#5E5E64]">Amount to be reserved</p>
                      <p class="text-[17px] font-bold text-[#8A5E00] tabular-nums">
                        {{ store.formatNgn(amt.totalAmount) }}
                      </p>
                    </div>
                  </div>

                  @if (hasSufficientBalance()) {
                    <p class="text-[13px] text-[#111113] leading-relaxed">
                      {{ store.formatNgn(amt.totalAmount) }} will be held securely in your wallet and only captured after delivery confirmation.
                    </p>
                  } @else {
                    <div class="pt-2 border-t border-[#F5B7B7]/60 space-y-3">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-[14px] font-bold text-[#D64545]">
                          Insufficient wallet balance
                        </p>
                        <span class="text-[13px] font-semibold text-[#D64545] tabular-nums">
                          Short by {{ store.formatNgn(shortfall()) }}
                        </span>
                      </div>
                      <button
                        type="button"
                        (click)="openTopUp()"
                        class="w-full h-[46px] rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold flex items-center justify-center gap-2"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add_circle_outline</mat-icon>
                        <span>Add funds ({{ store.formatNgn(recommendedTopUp()) }})</span>
                      </button>
                    </div>
                  }

                  @if (showTopUpDrawer()) {
                    <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-3">
                      <div class="flex items-center justify-between">
                        <p class="text-[14px] font-bold text-[#111113]">Add funds to blimi Wallet</p>
                        <button
                          type="button"
                          (click)="showTopUpDrawer.set(false)"
                          class="text-[12px] font-semibold text-[#5E5E64]"
                        >
                          Close
                        </button>
                      </div>
                      <div class="flex flex-wrap gap-2">
                        @for (preset of topUpPresets(); track preset) {
                          <button
                            type="button"
                            (click)="topUpAmount.set(preset)"
                            class="min-h-[38px] px-3 rounded-[10px] border text-[13px] font-semibold tabular-nums"
                            [class]="
                              topUpAmount() === preset
                                ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                                : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113]'
                            "
                          >
                            +{{ store.formatNgn(preset) }}
                          </button>
                        }
                      </div>
                      <div class="flex items-center gap-2">
                        <label for="custom-topup" class="sr-only">Top up amount</label>
                        <input
                          id="custom-topup"
                          type="number"
                          [value]="topUpAmount()"
                          (input)="onTopUpInput($event)"
                          class="flex-1 h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] font-semibold text-[#111113] tabular-nums"
                        />
                        <button
                          type="button"
                          [disabled]="store.walletBusy()"
                          (click)="submitTopUp()"
                          class="h-11 px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold disabled:opacity-60"
                        >
                          {{ store.walletBusy() ? 'Adding...' : 'Add funds' }}
                        </button>
                      </div>
                      @if (topUpError()) {
                        <p class="text-[12px] font-semibold text-[#D64545]">{{ topUpError() }}</p>
                      }
                    </div>
                  }
                </section>

                @if (orderError()) {
                  <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[13px] font-semibold text-[#D64545]">
                    {{ orderError() }}
                  </div>
                }
              </main>

              <!-- Fixed Primary Confirm Bar -->
              <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3.5 pb-safe">
                <div class="max-w-2xl mx-auto flex items-center justify-between gap-3">
                  <div>
                    <p class="text-[11px] font-semibold text-[#5E5E64]">Reserved from wallet</p>
                    <p class="text-[18px] font-extrabold text-[#111113] tabular-nums">
                      {{ store.formatNgn(amt.totalAmount) }}
                    </p>
                  </div>
                  @if (hasSufficientBalance()) {
                    <button
                      type="button"
                      [disabled]="confirming()"
                      (click)="confirmOrder()"
                      class="flex-1 max-w-[260px] h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      <span>{{ confirming() ? 'Confirming...' : 'Confirm Order' }}</span>
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">check_circle</mat-icon>
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="openTopUp()"
                      class="flex-1 max-w-[260px] h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2"
                    >
                      <span>Add funds to continue</span>
                    </button>
                  }
                </div>
              </div>
            }
          }
        }
      } @else {
        <main class="max-w-xl mx-auto px-5 py-12 text-center space-y-4">
          <p class="text-[15px] text-[#5E5E64]">This order summary is no longer available.</p>
          <a
            routerLink="/"
            class="inline-flex items-center justify-center h-12 px-6 rounded-[14px] bg-[#F5B800] text-black text-[14px] font-semibold"
          >
            Back to home
          </a>
        </main>
      }
    </div>
  `,
})
export class OrderSummaryPage {
  readonly store = inject(VokkoStore);
  private readonly logistics = inject(LogisticsTrackingService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly offerId = signal(this.route.snapshot.paramMap.get('offerId') ?? '');

  readonly request = computed(() => this.store.getRequest(this.requestId()));
  readonly offer = computed(() => this.store.getOffer(this.offerId()));
  readonly provider = computed(() => {
    const off = this.offer();
    return off ? this.store.getProvider(off.providerId) : undefined;
  });
  readonly amounts = computed(() => this.store.estimatedOrderAmounts(this.offerId()));

  readonly activeRecipient = signal<DeliveryRecipient | undefined>(this.request()?.deliveryRecipient);
  readonly editingRecipient = signal(false);
  readonly showTopUpDrawer = signal(false);
  readonly topUpAmount = signal(10000);
  readonly topUpError = signal<string | null>(null);
  readonly orderError = signal<string | null>(null);
  readonly confirming = signal(false);

  readonly recipientForm = new FormGroup({
    fullName: new FormControl('', [Validators.required]),
    phone: new FormControl('', [Validators.required]),
  });

  readonly hasSufficientBalance = computed(() => {
    const amt = this.amounts();
    if (!amt) return false;
    return this.store.walletAvailableBalance() >= amt.totalAmount;
  });

  readonly shortfall = computed(() => {
    const amt = this.amounts();
    if (!amt) return 0;
    return Math.max(0, amt.totalAmount - this.store.walletAvailableBalance());
  });

  readonly recommendedTopUp = computed(() => {
    const gap = this.shortfall();
    return Math.max(5000, Math.ceil(gap / 1000) * 1000);
  });

  readonly topUpPresets = computed(() => {
    const rec = this.recommendedTopUp();
    return Array.from(new Set([rec, 5000, 15000, 30000])).sort((a, b) => a - b);
  });

  itemVariationText(item: SelectedOrderItem): string {
    const svc = this.store.getService(item.serviceId);
    const breakdown = getVariationBreakdown(item, svc?.variationGroup);
    return breakdown.map((b) => `${b.label}: ${b.quantity}`).join(', ');
  }

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
      this.offerId.set(p.get('offerId') ?? '');
      this.activeRecipient.set(this.request()?.deliveryRecipient);
    });
  }

  saveRecipient(): void {
    if (this.recipientForm.invalid) return;
    const raw = this.recipientForm.getRawValue();
    this.activeRecipient.set({
      fullName: (raw.fullName ?? '').trim(),
      phone: (raw.phone ?? '').trim(),
    });
    this.editingRecipient.set(false);
  }

  clearRecipient(): void {
    this.activeRecipient.set(undefined);
    this.recipientForm.reset({fullName: '', phone: ''});
    this.editingRecipient.set(false);
  }

  openTopUp(): void {
    this.topUpAmount.set(this.recommendedTopUp());
    this.topUpError.set(null);
    this.showTopUpDrawer.set(true);
  }

  onTopUpInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val)) {
      this.topUpAmount.set(val);
    }
  }

  async submitTopUp(): Promise<void> {
    this.topUpError.set(null);
    const res = await this.store.topUpWallet(this.topUpAmount());
    if (!res.ok) {
      this.topUpError.set(res.error ?? 'Unable to add funds.');
      return;
    }
    this.showTopUpDrawer.set(false);
    this.orderError.set(null);
  }

  async confirmOrder(): Promise<void> {
    const off = this.offer();
    const prov = this.provider();
    if (!off || !prov || this.confirming()) return;

    this.confirming.set(true);
    this.orderError.set(null);

    try {
      const result = await this.store.confirmOrderFromOffer(off.id, this.activeRecipient());
      if (!result.ok || !result.booking) {
        if (result.insufficientFunds) {
          this.openTopUp();
        }
        this.orderError.set(result.error ?? 'Could not confirm order.');
        return;
      }

      const booking = result.booking;
      if (booking.pickupDeliveryIncluded) {
        await this.logistics.requestDispatch(booking, prov, 'customer_to_provider');
        await this.router.navigate(['/bookings', booking.id, 'track']);
        return;
      }

      await this.router.navigate(['/bookings', booking.id]);
    } finally {
      this.confirming.set(false);
    }
  }
}
