import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {getVariationBreakdown} from '../../core/catalogue-variations';
import {SelectedOrderItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-offer-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, ProviderCallModal],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-32">
      <app-vokko-header
        title="Choose provider"
        [backRoute]="'/requests/' + requestId() + '/offers'"
      />

      @if (offer(); as off) {
        @if (provider(); as prov) {
          @if (request(); as req) {
            <main class="max-w-2xl mx-auto px-5 py-6 space-y-5">
              @if (store.isOfferExpired(off)) {
                <div class="p-4 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[13px] text-[#D64545] flex items-center justify-between gap-3">
                  <span class="font-semibold">This offer has expired. Return to refresh matches.</span>
                  <a [routerLink]="['/requests', req.id, 'offers']" class="underline font-bold shrink-0">Refresh</a>
                </div>
              } @else if (off.isAvailable === false) {
                <div class="p-4 rounded-[14px] bg-[#FFF5DF] border border-[#EED9A5] text-[13px] text-[#6E4900] flex items-center justify-between gap-3">
                  <span class="font-semibold">This provider is no longer available for this booking.</span>
                  <a [routerLink]="['/requests', req.id, 'offers']" class="underline font-bold shrink-0">Back to offers</a>
                </div>
              }

              <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4 shadow-[0_3px_14px_rgba(17,17,19,0.03)]">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3.5 min-w-0">
                    <div
                      class="w-14 h-14 rounded-[14px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[17px] text-[#8A5E00] shrink-0"
                      [style.background-color]="prov.brandTint"
                    >
                      {{ prov.initials }}
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <h1 class="text-[19px] font-bold text-[#111113] truncate">{{ prov.name }}</h1>
                        @if (prov.verified) {
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00] shrink-0">
                            verified
                          </mat-icon>
                        }
                      </div>
                      @if (off.branchName || off.branchAddress) {
                        <p class="text-[12px] text-[#5E5E64] truncate">
                          {{ off.branchName || '' }}@if (off.branchName && off.branchAddress) { · }{{ off.branchAddress || '' }}
                        </p>
                      }
                      <p class="text-[13px] text-[#5E5E64] tabular-nums mt-0.5">
                        @if (prov.rating > 0) {
                          <span>★ {{ prov.rating.toFixed(1) }} ({{ prov.reviewCount }} reviews)</span>
                        } @else {
                          <span>No ratings yet</span>
                        }
                        @if (distanceKm() !== null) {
                          <span> · {{ distanceKm() }} km away</span>
                        }
                      </p>
                      <p class="text-[12px] font-medium mt-0.5" [class]="off.isAvailable === false ? 'text-[#C78316]' : 'text-[#1A7F4B]'">
                        {{ off.isAvailable === false ? 'Currently unavailable' : 'Available' }}
                        @if (off.expiresAt && !store.isOfferExpired(off)) {
                          <span class="text-[#5E5E64] font-normal"> · Offer expires {{ formatExpiry(off.expiresAt) }}</span>
                        }
                      </p>
                    </div>
                  </div>

                  @if (prov.phone) {
                    <button
                      type="button"
                      (click)="showCallModal.set(true)"
                      aria-label="Call provider"
                      class="min-h-[44px] min-w-[44px] rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0"
                    >
                      <mat-icon class="!text-[20px] !w-5 !h-5">call</mat-icon>
                    </button>
                  }
                </div>

                <div class="h-px bg-[#E6E6DF]"></div>

                <div class="flex items-center justify-between gap-4">
                  <div>
                    <p class="text-[12px] font-semibold text-[#5E5E64]">Service requested</p>
                    <p class="text-[16px] font-bold text-[#111113] mt-0.5">{{ req.serviceName }}</p>
                  </div>
                  <div class="text-right">
                    <p class="text-[12px] font-semibold text-[#5E5E64]">
                      {{ off.estimatedTotalKobo !== undefined ? 'Total payable' : 'Provider subtotal' }}
                    </p>
                    <p class="text-[24px] font-extrabold text-[#8A5E00] tabular-nums mt-0.5">
                      {{ store.formatNgn(off.estimatedTotalKobo ? Math.round(off.estimatedTotalKobo / 100) : off.proposedPrice) }}
                    </p>
                  </div>
                </div>

                @if (off.lineItems && off.lineItems.length > 0) {
                  <div class="pt-3 border-t border-[#E6E6DF] space-y-2">
                    <p class="text-[12px] font-semibold text-[#5E5E64]">Provider itemized pricing</p>
                    @for (line of off.lineItems; track line.productId + '-' + (line.serviceOperation ?? '')) {
                      <div class="flex items-center justify-between gap-3 text-[13px]">
                        <div class="min-w-0">
                          <p class="font-semibold text-[#111113] truncate">{{ line.productName }}</p>
                          <p class="text-[11px] text-[#5E5E64] tabular-nums">
                            {{ store.formatNgn(Math.round(line.unitPriceKobo / 100)) }} × {{ line.quantity }}
                            @if (line.serviceOperation) {
                              <span> · {{ line.serviceOperation.replace('_', ' ') }}</span>
                            }
                          </p>
                        </div>
                        <span class="font-bold text-[#111113] tabular-nums shrink-0">
                          {{ store.formatNgn(Math.round(line.lineTotalKobo / 100)) }}
                        </span>
                      </div>
                    }
                    <div class="pt-2 border-t border-[#E6E6DF]/70 space-y-1 text-[13px]">
                      @if (off.subtotalKobo !== undefined) {
                        <div class="flex justify-between">
                          <span class="text-[#5E5E64]">Provider subtotal</span>
                          <span class="font-semibold tabular-nums">{{ store.formatNgn(Math.round(off.subtotalKobo / 100)) }}</span>
                        </div>
                      }
                      @if (off.platformFeeKobo !== undefined) {
                        <div class="flex justify-between">
                          <span class="text-[#5E5E64]">Vokko platform fee</span>
                          <span class="font-semibold tabular-nums">{{ store.formatNgn(Math.round(off.platformFeeKobo / 100)) }}</span>
                        </div>
                      }
                      @if (req.fulfilmentMode === 'pickup_delivery') {
                        <div class="flex justify-between">
                          <span class="text-[#5E5E64]">Pickup &amp; return delivery</span>
                          <span class="text-[12px] text-[#5E5E64]">
                            @if (typeof off.deliveryFeeKobo === 'number') {
                              {{ store.formatNgn(Math.round(off.deliveryFeeKobo / 100)) }}
                            } @else {
                              Quoted after booking
                            }
                          </span>
                        </div>
                      }
                    </div>
                  </div>
                }
              </section>

              <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
                <h2 class="text-[15px] font-bold text-[#111113]">Your selected details</h2>
                <div class="space-y-2 text-[14px]">
                  <div class="flex justify-between gap-3">
                    <span class="text-[#5E5E64]">Booking type</span>
                    <span class="font-semibold text-[#111113]">
                      {{ req.bookingMode === 'instant' ? 'Instant booking' : 'Scheduled booking' }}
                    </span>
                  </div>
                  <div class="flex justify-between gap-3">
                    <span class="text-[#5E5E64]">Pickup address</span>
                    <span class="font-semibold text-[#111113] text-right">
                      {{ req.address.formattedAddress || (req.address.street + ', ' + req.address.area) }}
                    </span>
                  </div>
                  @if (req.fulfilmentMode === 'pickup_delivery' && req.deliveryAddress) {
                    <div class="flex justify-between gap-3">
                      <span class="text-[#5E5E64]">Return address</span>
                      <span class="font-semibold text-[#111113] text-right">
                        {{ req.deliveryAddress.id === req.address.id ? 'Same as pickup address' : (req.deliveryAddress.formattedAddress || (req.deliveryAddress.street + ', ' + req.deliveryAddress.area)) }}
                      </span>
                    </div>
                  }
                  <div class="flex justify-between gap-3">
                    <span class="text-[#5E5E64]">When</span>
                    <span class="font-semibold text-[#111113] tabular-nums text-right">
                      {{ req.scheduledDate }} · {{ req.scheduledSlot }}
                    </span>
                  </div>
                  @if (req.selectedItems && req.selectedItems.length > 0) {
                    <div class="pt-2 border-t border-[#E6E6DF] space-y-1.5">
                      <p class="text-[12px] font-semibold text-[#5E5E64]">
                        Selected items ({{ req.totalItemCount ?? req.selectedItems.length }})
                      </p>
                      <ul class="space-y-1 text-[13px]">
                        @for (item of req.selectedItems; track item.serviceId) {
                          <li class="flex items-start justify-between gap-2">
                            <span class="font-semibold text-[#111113]">
                              @if (item.subcategoryName) {<span class="text-[#5E5E64] font-medium">{{ item.subcategoryName }} · </span>}{{ item.productName }}
                              @if (itemVariationText(item); as varText) {
                                <span class="font-normal text-[#5E5E64]">({{ varText }})</span>
                              }
                              @if (item.notes?.trim()) {
                                <span class="block text-[11px] font-normal text-[#5E5E64]">Note: {{ item.notes }}</span>
                              }
                            </span>
                            <span class="font-bold text-[#8A5E00] tabular-nums shrink-0">× {{ item.quantity }}</span>
                          </li>
                        }
                      </ul>
                    </div>
                  }
                  @if (req.additionalDetails.trim()) {
                    <div class="pt-2 border-t border-[#E6E6DF]">
                      <p class="text-[12px] font-semibold text-[#5E5E64]">Customer instructions</p>
                      <p class="text-[14px] text-[#111113] mt-0.5">{{ req.additionalDetails }}</p>
                    </div>
                  }
                </div>
              </section>

              <div class="flex items-center justify-between px-1">
                <span class="text-[12px] text-[#5E5E64]">Fixed catalogue pricing · No counteroffers</span>
                <a
                  [routerLink]="['/providers', prov.id]"
                  class="text-[13px] font-semibold text-[#5E5E64] hover:text-[#111113]"
                >
                  View profile
                </a>
              </div>
            </main>

            <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3.5 pb-safe">
              <div class="max-w-2xl mx-auto">
                @if (store.isOfferExpired(off) || off.isAvailable === false) {
                  <a
                    [routerLink]="['/requests', req.id, 'offers']"
                    class="w-full h-[52px] rounded-[14px] bg-[#E6E6DF] text-[#111113] text-[15px] font-semibold flex items-center justify-center gap-2"
                  >
                    <span>Choose another provider</span>
                  </a>
                } @else {
                  <a
                    [routerLink]="['/order-summary', req.id, off.id]"
                    class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[16px] font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Continue</span>
                    <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">arrow_forward</mat-icon>
                  </a>
                }
              </div>
            </div>

            @if (showCallModal()) {
              <app-provider-call-modal
                [provider]="prov"
                [serviceName]="req.serviceName"
                [bookingRef]="req.reference"
                (closed)="showCallModal.set(false)"
              />
            }
          }
        }
      }
    </div>
  `,
})
export class OfferDetailsPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly Math = Math;
  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly offerId = signal(this.route.snapshot.paramMap.get('offerId') ?? '');
  readonly showCallModal = signal(false);

  readonly request = computed(() => this.store.getRequest(this.requestId()));
  readonly offer = computed(() => this.store.getOffer(this.offerId()));
  readonly provider = computed(() => {
    const off = this.offer();
    return off ? this.store.getProvider(off.providerId) : undefined;
  });

  readonly distanceKm = computed(() => {
    const off = this.offer();
    return typeof off?.distanceKm === 'number' && Number.isFinite(off.distanceKm)
      ? off.distanceKm
      : null;
  });

  formatExpiry(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  }

  itemVariationText(item: SelectedOrderItem): string {
    const svc = this.store.getService(item.serviceId);
    const breakdown = getVariationBreakdown(item, svc?.variationGroup);
    return breakdown.map((b) => `${b.label}: ${b.quantity}`).join(', ');
  }

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
      this.offerId.set(p.get('offerId') ?? '');
    });
  }
}
