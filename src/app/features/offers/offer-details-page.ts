import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-offer-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, ProviderCallModal],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-32">
      <app-vokko-header
        title="Choose provider"
        [backRoute]="'/requests/' + requestId() + '/offers'"
      />

      @if (offer(); as off) {
        @if (provider(); as prov) {
          @if (request(); as req) {
            <main class="max-w-2xl mx-auto px-5 py-6 space-y-5">
              <!-- Provider Business Card -->
              <section class="bg-white border border-[#E8EEEB] rounded-[20px] p-5 space-y-4 shadow-[0_3px_14px_rgba(23,33,29,0.03)]">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3.5 min-w-0">
                    <div
                      class="w-14 h-14 rounded-[14px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[17px] text-[#087F5B] shrink-0"
                      [style.background-color]="prov.brandTint"
                    >
                      {{ prov.initials }}
                    </div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <h1 class="text-[19px] font-bold text-[#17211D] truncate">{{ prov.name }}</h1>
                        @if (prov.verified) {
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B] shrink-0">
                            verified
                          </mat-icon>
                        }
                      </div>
                      <p class="text-[13px] text-[#75827C] tabular-nums mt-0.5">
                        ★ {{ prov.rating.toFixed(1) }} ({{ prov.reviewCount }} reviews)
                        @if (distanceKm(); as dist) {
                          <span> · {{ dist }} km away</span>
                        }
                      </p>
                      <p class="text-[13px] font-medium text-[#087F5B] mt-0.5">
                        {{ prov.availability }}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    (click)="showCallModal.set(true)"
                    aria-label="Call provider"
                    class="min-h-[44px] min-w-[44px] rounded-[12px] bg-[#E6F4EF] text-[#087F5B] flex items-center justify-center shrink-0"
                  >
                    <mat-icon class="!text-[20px] !w-5 !h-5">call</mat-icon>
                  </button>
                </div>

                <div class="h-px bg-[#E8EEEB]"></div>

                <div class="flex items-center justify-between gap-4">
                  <div>
                    <p class="text-[12px] font-semibold text-[#75827C]">Service offered</p>
                    <p class="text-[16px] font-bold text-[#17211D] mt-0.5">{{ req.serviceName }}</p>
                  </div>
                  <div class="text-right">
                    <p class="text-[12px] font-semibold text-[#75827C]">Agreed price</p>
                    <p class="text-[24px] font-extrabold text-[#087F5B] tabular-nums mt-0.5">
                      {{ store.formatNgn(off.proposedPrice) }}
                    </p>
                  </div>
                </div>
              </section>

              <!-- Customer's Selected Service Details -->
              <section class="bg-white border border-[#E8EEEB] rounded-[20px] p-5 space-y-3">
                <h2 class="text-[15px] font-bold text-[#17211D]">Your selected details</h2>
                <div class="space-y-2 text-[14px]">
                  <div class="flex justify-between gap-3">
                    <span class="text-[#75827C]">Location</span>
                    <span class="font-semibold text-[#17211D] text-right">
                      {{ req.address.street }}, {{ req.address.area }}
                    </span>
                  </div>
                  <div class="flex justify-between gap-3">
                    <span class="text-[#75827C]">When</span>
                    <span class="font-semibold text-[#17211D] tabular-nums text-right">
                      {{ req.scheduledDate }} · {{ req.scheduledSlot }}
                    </span>
                  </div>
                  @if (req.additionalDetails.trim()) {
                    <div class="pt-2 border-t border-[#E8EEEB]">
                      <p class="text-[12px] font-semibold text-[#75827C]">Notes</p>
                      <p class="text-[14px] text-[#17211D] mt-0.5">{{ req.additionalDetails }}</p>
                    </div>
                  }
                </div>
              </section>

              <!-- Quiet Counteroffer Option (preserves negotiation workflow) -->
              <div class="flex items-center justify-between px-1">
                <a
                  [routerLink]="['/requests', req.id, 'offers', off.id, 'counter']"
                  class="text-[13px] font-semibold text-[#087F5B] hover:underline inline-flex items-center gap-1"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">tune</mat-icon>
                  <span>Propose a different price (Counteroffer)</span>
                </a>
                <a
                  [routerLink]="['/providers', prov.id]"
                  class="text-[13px] font-semibold text-[#75827C] hover:text-[#17211D]"
                >
                  View profile
                </a>
              </div>
            </main>

            <!-- One Clear Action: Continue -> Separate Order Summary Page -->
            <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EEEB] px-5 py-3.5 pb-safe">
              <div class="max-w-2xl mx-auto">
                <a
                  [routerLink]="['/order-summary', req.id, off.id]"
                  class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[16px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Continue</span>
                  <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">arrow_forward</mat-icon>
                </a>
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
    const prov = this.provider();
    const req = this.request();
    if (!prov || !req) return null;
    const val = prov.distanceByArea[req.address.area];
    return typeof val === 'number' ? val : null;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
      this.offerId.set(p.get('offerId') ?? '');
    });
  }
}
