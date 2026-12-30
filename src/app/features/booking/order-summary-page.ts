import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {getVariationBreakdown} from '../../core/catalogue-variations';
import {
  DeliveryRecipient,
  FulfilmentMode,
  LaundryGenderGroup,
  SelectedOrderItem,
} from '../../core/models';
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
                <!-- Provider & Service -->
                <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4">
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
                        @if (off.branchName || off.branchAddress) {
                          <p class="text-[11px] text-[#5E5E64] truncate">
                            {{ off.branchName || '' }}@if (off.branchName && off.branchAddress) { · }{{ off.branchAddress || '' }}
                          </p>
                        }
                      </div>
                    </div>
                    @if (prov.rating > 0) {
                      <span class="text-[13px] font-semibold text-[#8A5E00] shrink-0 tabular-nums">
                        ★ {{ prov.rating.toFixed(1) }}
                      </span>
                    }
                  </div>

                  <div class="h-px bg-[#E6E6DF]"></div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
                    <div>
                      <p class="text-[12px] font-semibold text-[#5E5E64]">Service</p>
                      <p class="font-semibold text-[#111113] mt-0.5">{{ req.serviceName }}</p>
                      <p class="text-[12px] text-[#5E5E64] mt-0.5 tabular-nums">
                        {{ req.bookingMode === 'instant' ? 'Instant booking' : 'Scheduled' }} · {{ req.scheduledDate }} · {{ req.scheduledSlot }}
                      </p>
                    </div>
                    <div>
                      <p class="text-[12px] font-semibold text-[#5E5E64]">Pickup address</p>
                      <p class="font-semibold text-[#111113] mt-0.5">{{ req.address.label }} · {{ req.address.area }}</p>
                      <p class="text-[12px] text-[#5E5E64] truncate mt-0.5">{{ req.address.formattedAddress || req.address.street }}</p>
                    </div>
                  </div>
                  @if (off.expiresAt) {
                    <p class="text-[11px] font-medium" [class]="store.isOfferExpired(off) ? 'text-[#D64545]' : 'text-[#5E5E64]'">
                      {{ store.isOfferExpired(off) ? 'This offer has expired.' : 'Offer expires at ' + formatExpiry(off.expiresAt) }}
                    </p>
                  }
                </section>

                <!-- Grouped Order Items (Men / Women / Shared) -->
                @if (groupedItems().length > 0) {
                  <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4">
                    <h3 class="text-[16px] font-bold text-[#111113]">
                      Selected items ({{ req.totalItemCount ?? totalItemsCount() }})
                    </h3>
                    @for (section of groupedItems(); track section.group) {
                      <div class="space-y-2">
                        @if (groupedItems().length > 1 || section.group !== 'shared') {
                          <p class="text-[12px] font-bold uppercase tracking-wide text-[#8A5E00]">
                            {{ section.label }}
                          </p>
                        }
                        <div class="space-y-1.5">
                          @for (entry of section.items; track entry.key) {
                            <div class="flex items-start justify-between gap-3 text-[13px]">
                              <div class="min-w-0">
                                <p class="font-semibold text-[#111113]">
                                  {{ entry.item.productName }}
                                  @if (entry.item.unitLabel) {
                                    <span class="font-normal text-[#5E5E64]"> · {{ entry.item.unitLabel }}</span>
                                  }
                                </p>
                                @if (entry.item.serviceGroupLabel) {
                                  <p class="text-[11px] text-[#5E5E64]">{{ entry.item.serviceGroupLabel }}</p>
                                }
                                @if (itemVariationText(entry.item); as varText) {
                                  <p class="text-[11px] text-[#5E5E64]">{{ varText }}</p>
                                }
                              </div>
                              <span class="font-bold text-[#111113] tabular-nums shrink-0">
                                ×{{ entry.item.quantity }}
                              </span>
                            </div>
                          }
                        </div>
                      </div>
                    }
                  </section>
                }

                <!-- Provider Line Items (authoritative backend unit price & line total) -->
                @if (off.lineItems && off.lineItems.length > 0) {
                  <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4">
                    <h3 class="text-[16px] font-bold text-[#111113]">Provider pricing breakdown</h3>
                    @for (section of groupedLineItems(); track section.group) {
                      <div class="space-y-2">
                        @if (groupedLineItems().length > 1 || section.group !== 'shared') {
                          <p class="text-[12px] font-bold uppercase tracking-wide text-[#8A5E00]">
                            {{ section.label }}
                          </p>
                        }
                        <div class="space-y-2">
                          @for (line of section.items; track line.productId + '-' + (line.serviceOperation ?? '')) {
                            <div class="flex items-center justify-between gap-3 text-[13px]">
                              <div class="min-w-0">
                                <p class="font-semibold text-[#111113] truncate">{{ line.productName }}</p>
                                <p class="text-[11px] text-[#5E5E64] tabular-nums">
                                  Unit: {{ store.formatNgn(Math.round(line.unitPriceKobo / 100)) }} × {{ line.quantity }}
                                </p>
                              </div>
                              <span class="font-bold text-[#111113] tabular-nums shrink-0">
                                {{ store.formatNgn(Math.round(line.lineTotalKobo / 100)) }}
                              </span>
                            </div>
                          }
                        </div>
                      </div>
                    }
                  </section>
                }

                <!-- Fulfilment Options -->
                <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
                  <h3 class="text-[16px] font-bold text-[#111113]">Fulfilment option</h3>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      (click)="fulfilmentMode.set('pickup_delivery')"
                      class="p-3.5 rounded-[14px] border text-left transition-all space-y-1"
                      [class]="fulfilmentMode() === 'pickup_delivery' ? 'bg-[#FEF6D8]/70 border-[#F5B800]' : 'bg-[#FAFAF7] border-[#E6E6DF]'"
                    >
                      <div class="flex items-center gap-2">
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">local_shipping</mat-icon>
                        <span class="text-[13px] font-bold text-[#111113]">Provider Pickup &amp; Delivery</span>
                      </div>
                      <p class="text-[11px] text-[#5E5E64]">
                        Logistics fee is quoted from the backend after booking creation.
                      </p>
                    </button>

                    <button
                      type="button"
                      (click)="fulfilmentMode.set('self_dropoff')"
                      class="p-3.5 rounded-[14px] border text-left transition-all space-y-1"
                      [class]="fulfilmentMode() === 'self_dropoff' ? 'bg-[#FEF6D8]/70 border-[#F5B800]' : 'bg-[#FAFAF7] border-[#E6E6DF]'"
                    >
                      <div class="flex items-center gap-2">
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">storefront</mat-icon>
                        <span class="text-[13px] font-bold text-[#111113]">Self Drop-off &amp; Collection</span>
                      </div>
                      <p class="text-[11px] text-[#5E5E64]">
                        Drop off and collect directly at the provider's location.
                      </p>
                    </button>
                  </div>

                  @if (fulfilmentMode() === 'pickup_delivery') {
                    <div class="pt-3 border-t border-[#E6E6DF] space-y-3">
                      <div>
                        <p class="text-[12px] font-semibold text-[#5E5E64]">Pickup address</p>
                        <p class="text-[13px] font-semibold text-[#111113] mt-0.5">
                          {{ req.address.formattedAddress || (req.address.street + ', ' + req.address.area) }}
                        </p>
                      </div>
                      <div>
                        <label for="delivery-addr-select" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                          Return delivery address
                        </label>
                        <select
                          id="delivery-addr-select"
                          [value]="deliveryAddressId()"
                          (change)="onDeliveryAddressChange($event)"
                          class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                        >
                          <option [value]="req.address.id">Same as pickup address</option>
                          @for (addr of store.addresses(); track addr.id) {
                            @if (addr.id !== req.address.id) {
                              <option [value]="addr.id">
                                {{ addr.label }} — {{ addr.formattedAddress || addr.street }}
                              </option>
                            }
                          }
                        </select>
                      </div>

                      <!-- Optional Delivery Recipient -->
                      <div class="flex items-center justify-between gap-2 pt-1">
                        <div class="text-[12px]">
                          <span class="text-[#5E5E64]">Contact recipient: </span>
                          <span class="font-semibold text-[#111113]">
                            @if (activeRecipient(); as alt) {
                              {{ alt.fullName }} · {{ alt.phone }}
                            } @else {
                              {{ store.profile().fullName }} (You)
                            }
                          </span>
                        </div>
                        <button
                          type="button"
                          (click)="editingRecipient.set(!editingRecipient())"
                          class="text-[12px] font-semibold text-[#8A5E00] hover:underline shrink-0"
                        >
                          {{ editingRecipient() ? 'Done' : 'Change' }}
                        </button>
                      </div>

                      @if (editingRecipient()) {
                        <form [formGroup]="recipientForm" (ngSubmit)="saveRecipient()" class="space-y-2.5 pt-2">
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              formControlName="fullName"
                              placeholder="Recipient full name"
                              class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px]"
                            />
                            <input
                              type="tel"
                              formControlName="phone"
                              placeholder="Recipient phone"
                              class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px]"
                            />
                          </div>
                          <div class="flex justify-end gap-2">
                            <button type="button" (click)="clearRecipient()" class="text-[12px] font-semibold text-[#5E5E64] px-2">
                              Use my details
                            </button>
                            <button type="submit" class="min-h-[36px] px-3.5 rounded-[10px] bg-[#F5B800] text-black text-[12px] font-semibold">
                              Save
                            </button>
                          </div>
                        </form>
                      }
                    </div>
                  } @else {
                    <div class="pt-3 border-t border-[#E6E6DF] text-[13px] space-y-1">
                      <p class="font-semibold text-[#111113]">Provider drop-off address</p>
                      @if (prov.facilityAddress.street || prov.facilityAddress.area) {
                        <p class="text-[#5E5E64]">
                          {{ prov.facilityAddress.street }} {{ prov.facilityAddress.area }} {{ prov.facilityAddress.city }}
                        </p>
                      } @else {
                        <p class="text-[#5E5E64]">
                          Provider address is shared by the backend once booking is confirmed.
                        </p>
                      }
                      @if (prov.phone) {
                        <p class="text-[#5E5E64]">Phone: {{ prov.phone }}</p>
                      }
                    </div>
                  }
                </section>

                <!-- Authoritative Totals -->
                <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
                  <h3 class="text-[16px] font-bold text-[#111113]">Order total</h3>
                  <div class="space-y-2 text-[14px]">
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Provider subtotal</span>
                      <span class="font-semibold text-[#111113] tabular-nums">{{ store.formatNgn(amt.agreedPrice) }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Vokko platform fee</span>
                      <span class="font-semibold text-[#111113] tabular-nums">
                        @if (amt.platformFee !== null) {
                          {{ store.formatNgn(amt.platformFee) }}
                        } @else {
                          Calculated by backend
                        }
                      </span>
                    </div>
                    @if (fulfilmentMode() === 'pickup_delivery') {
                      <div class="flex justify-between">
                        <span class="text-[#5E5E64]">Logistics fee</span>
                        <span class="text-[12px] font-medium text-[#5E5E64] tabular-nums">
                          @if (amt.logisticsQuoted) {
                            {{ store.formatNgn(amt.deliveryFee) }}
                          } @else {
                            Quoted after booking
                          }
                        </span>
                      </div>
                    }
                    <div class="pt-3 border-t border-[#E6E6DF] flex justify-between text-[17px] font-extrabold">
                      <span class="text-[#111113]">Total payable</span>
                      <span class="text-[#8A5E00] tabular-nums">
                        @if (amt.totalAmount !== null) {
                          {{ store.formatNgn(amt.totalAmount) }}
                        } @else {
                          Confirmed on booking
                        }
                      </span>
                    </div>
                  </div>
                </section>

                <!-- Payment Method Selector: Kora Pay vs Wallet -->
                <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
                  <h3 class="text-[16px] font-bold text-[#111113]">Payment method</h3>
                  <div class="grid grid-cols-1 gap-2.5" [class.sm:grid-cols-2]="store.walletStatus() !== 'disabled'">
                    <button
                      type="button"
                      (click)="paymentMethod.set('kora')"
                      class="p-3.5 rounded-[14px] border text-left space-y-1"
                      [class]="paymentMethod() === 'kora' ? 'bg-[#FEF6D8]/70 border-[#F5B800]' : 'bg-[#FAFAF7] border-[#E6E6DF]'"
                    >
                      <div class="flex items-center gap-2">
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">credit_card</mat-icon>
                        <span class="text-[13px] font-bold text-[#111113]">Kora Pay</span>
                      </div>
                      <p class="text-[11px] text-[#5E5E64]">Card, bank transfer, or USSD checkout.</p>
                    </button>

                    @if (store.walletStatus() !== 'disabled') {
                      <button
                        type="button"
                        (click)="paymentMethod.set('wallet')"
                        class="p-3.5 rounded-[14px] border text-left space-y-1"
                        [class]="paymentMethod() === 'wallet' ? 'bg-[#FEF6D8]/70 border-[#F5B800]' : 'bg-[#FAFAF7] border-[#E6E6DF]'"
                      >
                        <div class="flex items-center gap-2">
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">account_balance_wallet</mat-icon>
                          <span class="text-[13px] font-bold text-[#111113]">blimi Wallet</span>
                        </div>
                        <p class="text-[11px] text-[#5E5E64] tabular-nums">
                          @if (store.walletStatus() === 'loading') {
                            Checking balance...
                          } @else if (store.walletStatus() === 'error') {
                            Balance unavailable right now
                          } @else {
                            Available: {{ store.formatNgn(store.walletAvailableBalance()) }}
                          }
                        </p>
                      </button>
                    }
                  </div>
                  @if (paymentMethod() === 'wallet' && !hasSufficientBalance()) {
                    <p class="text-[12px] font-semibold text-[#D64545]">
                      Insufficient wallet balance. Switch to Kora Pay or fund your wallet first.
                    </p>
                  }
                </section>

                @if (store.isOfferExpired(off)) {
                  <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[13px] text-[#D64545] flex items-center justify-between gap-3">
                    <span class="font-semibold">This offer has expired and can no longer be booked.</span>
                    <a [routerLink]="['/requests', req.id, 'offers']" class="underline font-bold shrink-0">Refresh matches</a>
                  </div>
                } @else if (off.isAvailable === false) {
                  <div class="p-3.5 rounded-[14px] bg-[#FFF5DF] border border-[#EED9A5] text-[13px] text-[#6E4900] flex items-center justify-between gap-3">
                    <span class="font-semibold">This provider is no longer available.</span>
                    <a [routerLink]="['/requests', req.id, 'offers']" class="underline font-bold shrink-0">Choose another</a>
                  </div>
                }

                @if (orderError()) {
                  <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[13px] text-[#D64545] space-y-2">
                    <p class="font-semibold">{{ orderError() }}</p>
                    <div class="flex items-center gap-3 flex-wrap text-[12px] font-bold">
                      @if (orderErrorKind() === 'expired' || orderErrorKind() === 'unavailable') {
                        <a [routerLink]="['/requests', req.id, 'offers']" class="underline">
                          Refresh matches
                        </a>
                      }
                      @if (orderErrorKind() === 'network') {
                        <a routerLink="/bookings" class="underline">Check My Bookings</a>
                      }
                    </div>
                  </div>
                }
              </main>

              <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3.5 pb-safe">
                <div class="max-w-2xl mx-auto flex items-center justify-between gap-3">
                  <div>
                    <p class="text-[11px] font-semibold text-[#5E5E64]">
                      {{ paymentMethod() === 'wallet' ? 'blimi Wallet' : 'Kora Pay' }}
                    </p>
                    <p class="text-[18px] font-extrabold text-[#111113] tabular-nums">
                      @if (amt.totalAmount !== null) {
                        {{ store.formatNgn(amt.totalAmount) }}
                      } @else {
                        Calculated on booking
                      }
                    </p>
                  </div>
                  <button
                    type="button"
                    [disabled]="confirming() || store.isOfferExpired(off) || off.isAvailable === false || (paymentMethod() === 'wallet' && !hasSufficientBalance())"
                    (click)="confirmOrder()"
                    class="flex-1 max-w-[260px] h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <span>{{ confirming() ? 'Processing...' : paymentMethod() === 'kora' ? 'Proceed to Payment' : 'Confirm Order' }}</span>
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">arrow_forward</mat-icon>
                  </button>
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
  readonly Math = Math;
  readonly store = inject(VokkoStore);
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

  readonly fulfilmentMode = signal<FulfilmentMode>(
    this.request()?.fulfilmentMode ??
      (this.request()?.categoryId && this.store.isLaundryCategory(this.request()!.categoryId)
        ? 'pickup_delivery'
        : 'self_dropoff'),
  );
  readonly deliveryAddressId = signal<string>(
    this.request()?.deliveryAddress?.id ?? this.request()?.address.id ?? '',
  );
  readonly paymentMethod = signal<'kora' | 'wallet'>('kora');

  readonly activeRecipient = signal<DeliveryRecipient | undefined>(this.request()?.deliveryRecipient);
  readonly editingRecipient = signal(false);
  readonly orderError = signal<string | null>(null);
  readonly orderErrorKind = signal<'expired' | 'unavailable' | 'rejected' | 'network' | 'validation' | null>(null);
  readonly confirming = signal(false);

  readonly recipientForm = new FormGroup({
    fullName: new FormControl('', [Validators.required]),
    phone: new FormControl('', [Validators.required]),
  });

  readonly totalItemsCount = computed(() =>
    (this.request()?.selectedItems ?? []).reduce((s, i) => s + i.quantity, 0),
  );

  readonly groupedItems = computed(() => {
    const items = this.request()?.selectedItems ?? [];
    const order: {group: LaundryGenderGroup; label: string}[] = [
      {group: 'women', label: 'Female'},
      {group: 'men', label: 'Male'},
      {group: 'shared', label: 'Shared'},
    ];
    return order
      .map((sec) => ({
        ...sec,
        items: items
          .filter((i) => (i.genderGroup ?? 'shared') === sec.group)
          .map((item, idx) => ({key: `${item.serviceId}-${sec.group}-${idx}`, item})),
      }))
      .filter((sec) => sec.items.length > 0);
  });

  readonly groupedLineItems = computed(() => {
    const off = this.offer();
    const req = this.request();
    if (!off?.lineItems || !req) return [];

    const itemGenderMap = new Map<string, LaundryGenderGroup>();
    for (const sel of req.selectedItems ?? []) {
      itemGenderMap.set(sel.productId, sel.genderGroup ?? 'shared');
      itemGenderMap.set(sel.serviceId, sel.genderGroup ?? 'shared');
    }

    const order: {group: LaundryGenderGroup; label: string}[] = [
      {group: 'women', label: 'Female'},
      {group: 'men', label: 'Male'},
      {group: 'shared', label: 'Shared'},
    ];

    return order
      .map((sec) => ({
        ...sec,
        items: off.lineItems!.filter((line) => {
          const g = itemGenderMap.get(line.productId) ?? 'shared';
          return g === sec.group;
        }),
      }))
      .filter((sec) => sec.items.length > 0);
  });

  readonly hasSufficientBalance = computed(() => {
    const amt = this.amounts();
    if (!amt || amt.totalAmount === null) return false;
    return this.store.walletAvailableBalance() >= amt.totalAmount;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
      this.offerId.set(p.get('offerId') ?? '');
      const req = this.request();
      this.activeRecipient.set(req?.deliveryRecipient);
      this.deliveryAddressId.set(req?.deliveryAddress?.id ?? req?.address.id ?? '');
    });
    if (this.store.walletStatus() === 'idle' && this.store.customerApi.hasLiveSession()) {
      void this.store.syncWalletFromBackend();
    }
  }

  onDeliveryAddressChange(event: Event): void {
    const id = (event.target as HTMLSelectElement | null)?.value ?? '';
    this.deliveryAddressId.set(id);
    this.store.updateBookingDraft({deliveryAddressId: id});
  }

  itemVariationText(item: SelectedOrderItem): string {
    const svc = this.store.getService(item.serviceId);
    const breakdown = getVariationBreakdown(item, svc?.variationGroup);
    return breakdown.map((b) => `${b.label}: ${b.quantity}`).join(', ');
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

  formatExpiry(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  }

  async confirmOrder(): Promise<void> {
    const off = this.offer();
    const prov = this.provider();
    if (!off || !prov || this.confirming()) return;

    this.confirming.set(true);
    this.orderError.set(null);
    this.orderErrorKind.set(null);
    this.store.updateBookingDraft({
      fulfilmentMode: this.fulfilmentMode(),
      deliveryAddressId: this.deliveryAddressId(),
    });

    try {
      const result = await this.store.confirmOrderFromOffer(
        off.id,
        this.activeRecipient(),
        this.paymentMethod(),
        this.deliveryAddressId(),
      );
      if (!result.ok || !result.booking) {
        this.orderErrorKind.set(result.errorKind ?? 'rejected');
        this.orderError.set(result.error ?? 'Could not confirm order.');
        return;
      }

      const booking = result.booking;
      if (this.paymentMethod() === 'kora') {
        if (result.paymentUrl) {
          window.location.assign(result.paymentUrl);
          return;
        }
        await this.router.navigate(['/checkout', booking.id], {
          queryParams: result.paymentReference ? {ref: result.paymentReference} : undefined,
        });
        return;
      }

      await this.router.navigate(['/bookings', booking.id]);
    } finally {
      this.confirming.set(false);
    }
  }
}
