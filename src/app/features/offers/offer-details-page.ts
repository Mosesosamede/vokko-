import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {DEFAULT_DELIVERY_FEE, DEFAULT_NO_SHOW_FEE, DEFAULT_PICKUP_FEE, VokkoStore} from '../../core/vokko-store';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-offer-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, ProviderCallModal],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-32">
      <app-vokko-header
        title="Offer details"
        [backRoute]="'/requests/' + requestId() + '/offers'"
      />

      @if (offer(); as off) {
        @if (provider(); as prov) {
          @if (request(); as req) {
            <main class="max-w-3xl mx-auto px-5 py-5 space-y-5">
              <!-- Provider summary -->
              <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-14 h-14 rounded-[14px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[17px] text-[#087F5B] shrink-0"
                    [style.background-color]="prov.brandTint"
                  >
                    {{ prov.initials }}
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <h2 class="text-[17px] font-bold text-[#17211D] truncate">{{ prov.name }}</h2>
                      @if (prov.verified) {
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B]">verified</mat-icon>
                      }
                    </div>
                    <p class="text-[13px] text-[#75827C] tabular-nums flex items-center gap-1 mt-0.5">
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#C78316]">star</mat-icon>
                      <span class="font-semibold text-[#17211D]">{{ prov.rating.toFixed(1) }}</span>
                      <span>({{ prov.reviewCount }} reviews)</span>
                    </p>
                  </div>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    (click)="showCallModal.set(true)"
                    aria-label="Call provider"
                    class="min-h-[44px] min-w-[44px] rounded-[12px] bg-[#E6F4EF] text-[#087F5B] flex items-center justify-center"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">call</mat-icon>
                  </button>
                  <a
                    [routerLink]="['/providers', prov.id]"
                    class="min-h-[44px] px-3.5 rounded-[12px] border border-[#DCE8E2] text-[#087F5B] text-[13px] font-semibold inline-flex items-center whitespace-nowrap"
                  >
                    View profile
                  </a>
                </div>
              </section>

              <!-- Price comparison & Fee Summary -->
              <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-4">
                <div class="grid grid-cols-2 gap-4">
                  <div class="p-3.5 rounded-[12px] bg-[#E6F4EF] border border-[#B7E4D4]">
                    <p class="text-[12px] font-semibold text-[#066447]">Provider's offer</p>
                    <p class="text-[24px] font-extrabold text-[#17211D] tabular-nums mt-0.5">
                      {{ store.formatNgn(off.proposedPrice) }}
                    </p>
                  </div>
                  <div class="p-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E8EEEB]">
                    <p class="text-[12px] font-semibold text-[#75827C]">Your budget</p>
                    <p class="text-[22px] font-bold text-[#75827C] tabular-nums mt-0.5">
                      {{ store.formatNgn(req.budgetAmount) }}
                    </p>
                  </div>
                </div>

                <div class="pt-2 border-t border-[#E8EEEB] space-y-2 text-[13px]">
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Service fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(off.proposedPrice) }}</span>
                  </div>
                  @if (pickupIncluded()) {
                    <div class="flex justify-between">
                      <span class="text-[#75827C]">Pickup fee</span>
                      <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(defaultPickupFee) }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-[#75827C]">Delivery fee</span>
                      <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(defaultDeliveryFee) }}</span>
                    </div>
                  }
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Platform charge</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(estimatedPlatformFee()) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">No-show fee policy</span>
                    <span class="font-medium text-[#75827C] tabular-nums">{{ store.formatNgn(defaultNoShowFee) }} if unavailable</span>
                  </div>
                  <div class="pt-2 border-t border-[#E8EEEB] flex justify-between text-[15px] font-bold">
                    <span class="text-[#17211D]">Estimated total on booking</span>
                    <span class="text-[#087F5B] tabular-nums">{{ store.formatNgn(estimatedTotal()) }}</span>
                  </div>
                </div>

                <div class="space-y-1.5 pt-2 border-t border-[#E8EEEB]">
                  <p class="text-[12px] font-semibold text-[#75827C]">Message from {{ prov.name }}</p>
                  <p class="text-[14px] text-[#17211D] leading-relaxed">{{ off.message }}</p>
                </div>

                <div class="flex items-center justify-between text-[13px] pt-2 border-t border-[#E8EEEB]">
                  <span class="text-[#75827C]">Proposed schedule</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">{{ off.availabilityLabel }}</span>
                </div>
              </section>

              <!-- Service details -->
              <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2">
                <div class="flex items-center justify-between">
                  <h3 class="text-[15px] font-semibold text-[#17211D]">Service details</h3>
                  <span class="text-[12px] text-[#75827C] tabular-nums">{{ req.reference }}</span>
                </div>
                <p class="text-[14px] font-medium text-[#17211D]">{{ req.serviceName }}</p>
                <p class="text-[13px] text-[#75827C]">
                  {{ req.address.street }}, {{ req.address.area }}
                </p>
              </section>

              <!-- Link to negotiation history -->
              <a
                [routerLink]="['/requests', req.id, 'offers', off.id, 'history']"
                class="bg-white border border-[#E8EEEB] hover:border-[#087F5B] rounded-[16px] p-4 flex items-center justify-between transition-colors"
              >
                <div class="flex items-center gap-3">
                  <mat-icon class="text-[#087F5B]">chat_bubble_outline</mat-icon>
                  <div>
                    <p class="text-[15px] font-semibold text-[#17211D]">Negotiation history</p>
                    <p class="text-[12px] text-[#75827C]">
                      {{ off.history.length }} timeline updates
                    </p>
                  </div>
                </div>
                <mat-icon class="text-[#A0AAA5]">chevron_right</mat-icon>
              </a>
            </main>

            <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EEEB] px-5 py-3.5 pb-safe">
              <div class="max-w-3xl mx-auto flex items-center gap-3">
                <a
                  [routerLink]="['/requests', req.id, 'offers', off.id, 'counter']"
                  class="flex-1 h-[52px] rounded-[14px] bg-white border border-[#DCE8E2] text-[#087F5B] text-[15px] font-semibold flex items-center justify-center transition-colors"
                >
                  Counteroffer
                </a>
                <button
                  type="button"
                  (click)="acceptOffer()"
                  class="flex-[1.4] h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
                >
                  Accept & book
                </button>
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
  private readonly router = inject(Router);

  readonly defaultPickupFee = DEFAULT_PICKUP_FEE;
  readonly defaultDeliveryFee = DEFAULT_DELIVERY_FEE;
  readonly defaultNoShowFee = DEFAULT_NO_SHOW_FEE;

  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly offerId = signal(this.route.snapshot.paramMap.get('offerId') ?? '');
  readonly showCallModal = signal(false);

  readonly request = computed(() => this.store.getRequest(this.requestId()));
  readonly offer = computed(() => this.store.getOffer(this.offerId()));
  readonly provider = computed(() => {
    const off = this.offer();
    return off ? this.store.getProvider(off.providerId) : undefined;
  });

  readonly pickupIncluded = computed(() => {
    const req = this.request();
    if (!req) return false;
    const isLaundry = this.store.isLaundryCategory(req.categoryId);
    return req.answers['pickupDelivery'] === true || (isLaundry && req.answers['pickupDelivery'] !== false);
  });

  readonly estimatedPlatformFee = computed(() => {
    const off = this.offer();
    return off ? this.store.estimatePlatformFee(off.proposedPrice) : 0;
  });

  readonly estimatedTotal = computed(() => {
    const off = this.offer();
    if (!off) return 0;
    const pickup = this.pickupIncluded() ? DEFAULT_PICKUP_FEE + DEFAULT_DELIVERY_FEE : 0;
    return off.proposedPrice + pickup + this.estimatedPlatformFee();
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
      this.offerId.set(p.get('offerId') ?? '');
    });
  }

  acceptOffer(): void {
    const booking = this.store.acceptOffer(this.offerId());
    if (!booking) return;
    this.router.navigate(['/requests', this.requestId(), 'accepted', booking.id]);
  }
}
