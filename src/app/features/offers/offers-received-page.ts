import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {getVariationBreakdown} from '../../core/catalogue-variations';
import {SelectedOrderItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';
import {coordsForArea, MapPin, MapProviderMarker, VokkoMap} from '../../shared/vokko-map';

@Component({
  selector: 'app-offers-received-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, VokkoMap],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-12">
      <app-vokko-header
        title="Nearby providers"
        [subtitle]="request()?.serviceName ?? 'Compare options'"
        backRoute="/book"
      />

      <main class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
        @if (request(); as req) {
          <!-- Map-Based Provider Discovery (Gokada ride-booking feel) -->
          <section class="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 items-start">
            <div class="lg:sticky lg:top-20 space-y-2.5">
              <app-vokko-map
                mode="discovery"
                [pickupPin]="pickupPin()"
                [providers]="mapMarkers()"
                (providerSelected)="onMarkerSelected($event)"
                containerClass="h-[250px] sm:h-[300px] lg:h-[440px] rounded-[22px] shadow-[0_6px_22px_rgba(17,17,19,0.06)]"
              />
              <div class="bg-white border border-[#E6E6DF] rounded-[16px] px-4 py-3 space-y-2">
                <div class="flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-[13px] font-bold text-[#111113] truncate">{{ req.serviceName }}</p>
                    <p class="text-[12px] text-[#5E5E64] truncate tabular-nums">
                      @if (req.selectedItems?.length) {
                        {{ req.address.area }} · {{ req.totalItemCount ?? req.selectedItems?.length }} items · Provider rates
                      } @else {
                        {{ req.address.area }} · Budget {{ store.formatNgn(req.budgetAmount) }}
                      }
                    </p>
                  </div>
                  <a
                    routerLink="/book"
                    class="text-[12px] font-semibold text-[#8A5E00] hover:underline shrink-0"
                  >
                    Edit request
                  </a>
                </div>
                @if (req.selectedItems && req.selectedItems.length > 0) {
                  <div class="flex flex-wrap gap-1.5 pt-1 border-t border-[#E6E6DF]/70">
                    @for (item of req.selectedItems; track item.serviceId) {
                      <span class="px-2 py-0.5 rounded-full bg-[#FAFAF7] border border-[#E6E6DF] text-[11px] font-semibold text-[#111113] tabular-nums">
                        @if (item.subcategoryName) {<span>{{ item.subcategoryName }} · </span>}{{ item.productName }} × {{ item.quantity }}@if (itemVariationText(item); as varText) {<span> ({{ varText }})</span>}
                      </span>
                    }
                  </div>
                }
              </div>
            </div>

            <!-- Simple Provider Selection Cards -->
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2">
                  <p class="text-[14px] font-bold text-[#111113] tabular-nums">
                    {{ sortedOffers().length }} {{ sortedOffers().length === 1 ? 'provider' : 'providers' }} nearby
                  </p>
                  @if (req.backendOrderId && store.customerApi.hasLiveSession()) {
                    <button
                      type="button"
                      [disabled]="refreshing()"
                      (click)="refreshMatches()"
                      class="min-h-[32px] px-2.5 rounded-full border border-[#E4DFC8] bg-white hover:bg-[#FEF6D8] text-[11px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 disabled:opacity-60"
                    >
                      <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">refresh</mat-icon>
                      <span>{{ refreshing() ? 'Refreshing...' : 'Refresh matches' }}</span>
                    </button>
                  }
                </div>
                <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    (click)="sortBy.set('best_fit')"
                    class="h-8 px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                    [class]="
                      sortBy() === 'best_fit'
                        ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                        : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                    "
                  >
                    Best fit
                  </button>
                  <button
                    type="button"
                    (click)="sortBy.set('nearest')"
                    class="h-8 px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                    [class]="
                      sortBy() === 'nearest'
                        ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                        : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                    "
                  >
                    Nearest
                  </button>
                  <button
                    type="button"
                    (click)="sortBy.set('lowest_price')"
                    class="h-8 px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                    [class]="
                      sortBy() === 'lowest_price'
                        ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                        : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                    "
                  >
                    Lowest price
                  </button>
                  <button
                    type="button"
                    (click)="sortBy.set('highest_price')"
                    class="h-8 px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                    [class]="
                      sortBy() === 'highest_price'
                        ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                        : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                    "
                  >
                    Highest price
                  </button>
                </div>
              </div>

              @if (refreshError()) {
                <p class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[12px] px-3 py-2.5">
                  {{ refreshError() }}
                </p>
              }

              @for (offer of sortedOffers(); track offer.id) {
                @if (store.getProvider(offer.providerId); as prov) {
                  <article
                    class="bg-white rounded-[18px] p-4 transition-all space-y-3"
                    [class]="
                      selectedOfferId() === offer.id
                        ? 'border-2 border-[#F5B800] shadow-[0_6px_20px_rgba(245,184,0,0.12)]'
                        : 'border border-[#E6E6DF] shadow-[0_2px_10px_rgba(17,17,19,0.03)]'
                    "
                  >
                    <div class="flex items-start justify-between gap-3">
                      <div class="flex items-center gap-3 min-w-0">
                        <div
                          class="w-11 h-11 rounded-[12px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[14px] text-[#8A5E00] shrink-0"
                          [style.background-color]="prov.brandTint"
                        >
                          {{ prov.initials }}
                        </div>
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5">
                            <h2 class="text-[15px] font-bold text-[#111113] truncate">
                              {{ prov.name }}
                            </h2>
                            @if (prov.verified) {
                              <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#8A5E00] shrink-0">
                                verified
                              </mat-icon>
                            }
                          </div>
                          <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                            @if (offerDistance(offer.distanceKm, prov.id, req.address.area); as dist) {
                              <span>{{ dist }} km away</span>
                            }
                            @if (prov.rating > 0) {
                              <span>@if (offerDistance(offer.distanceKm, prov.id, req.address.area)) { · }★ {{ prov.rating.toFixed(1) }}</span>
                            } @else {
                              <span>@if (offerDistance(offer.distanceKm, prov.id, req.address.area)) { · }No ratings yet</span>
                            }
                          </p>
                          <p class="text-[12px] text-[#8A5E00] font-medium mt-0.5 truncate">
                            {{ offer.isAvailable === true ? 'Available today' : offer.isAvailable === false ? 'Scheduled slots' : prov.availability }}
                          </p>
                        </div>
                      </div>

                      <div class="text-right shrink-0">
                        <p class="text-[18px] font-extrabold text-[#111113] tabular-nums">
                          {{ store.formatNgn(displayPrice(offer)) }}
                        </p>
                        <p class="text-[11px] font-medium text-[#5E5E64]">
                          @if (offer.platformFeeKobo !== undefined && offer.platformFeeKobo > 0) {
                            Incl. {{ store.formatNgn(Math.round(offer.platformFeeKobo / 100)) }} fee
                          } @else {
                            Provider subtotal
                          }
                        </p>
                      </div>
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-1">
                      <span class="text-[11px] text-[#5E5E64]">
                        @if (offer.lineItems?.length) {
                          {{ offer.lineItems!.length }} priced {{ offer.lineItems!.length === 1 ? 'item' : 'items' }}
                        } @else {
                          Catalogue provider rates
                        }
                      </span>
                      <a
                        [routerLink]="['/requests', req.id, 'offers', offer.id]"
                        class="min-h-[42px] px-5 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap"
                      >
                        Select
                      </a>
                    </div>
                  </article>
                }
              } @empty {
                <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-8 text-center space-y-2">
                  <mat-icon class="!text-[40px] !w-10 !h-10 text-[#919198]">location_searching</mat-icon>
                  <h3 class="text-[16px] font-semibold text-[#111113]">No nearby providers yet</h3>
                  <p class="text-[13px] text-[#5E5E64]">
                    Try adjusting your area or budget to see more nearby options.
                  </p>
                </div>
              }
            </div>
          </section>
        } @else {
          <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-8 text-center space-y-3">
            <p class="text-[15px] text-[#5E5E64]">Request not found.</p>
            <button
              type="button"
              (click)="goHome()"
              class="h-12 px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold"
            >
              Back to home
            </button>
          </div>
        }
      </main>
    </div>
  `,
})
export class OffersReceivedPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly Math = Math;
  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly sortBy = signal<'best_fit' | 'lowest_price' | 'highest_price' | 'nearest'>('best_fit');
  readonly selectedOfferId = signal<string | null>(null);
  readonly refreshing = signal(false);
  readonly refreshError = signal<string | null>(null);

  readonly request = computed(() => this.store.getRequest(this.requestId()));

  readonly sortedOffers = computed(() => {
    const req = this.request();
    const list = this.store
      .getOffersForRequest(this.requestId())
      .filter((o) => o.status !== 'declined');
    const sort = this.sortBy();
    if (sort === 'lowest_price') {
      return [...list].sort((a, b) => this.displayPrice(a) - this.displayPrice(b));
    }
    if (sort === 'highest_price') {
      return [...list].sort((a, b) => this.displayPrice(b) - this.displayPrice(a));
    }
    if (sort === 'nearest' && req) {
      return [...list].sort((a, b) => {
        const da = this.offerDistance(a.distanceKm, a.providerId, req.address.area) ?? Number.MAX_SAFE_INTEGER;
        const db = this.offerDistance(b.distanceKm, b.providerId, req.address.area) ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }
    return [...list].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
  });

  displayPrice(offer: {proposedPrice: number; estimatedTotalKobo?: number; subtotalKobo?: number}): number {
    if (typeof offer.estimatedTotalKobo === 'number' && offer.estimatedTotalKobo > 0) {
      return Math.round(offer.estimatedTotalKobo / 100);
    }
    if (typeof offer.subtotalKobo === 'number' && offer.subtotalKobo > 0) {
      return Math.round(offer.subtotalKobo / 100);
    }
    return offer.proposedPrice;
  }

  readonly pickupPin = computed<MapPin>(() => {
    const area = this.request()?.address.area ?? 'Victoria Island';
    const coords = coordsForArea(area);
    return {
      label: 'You',
      area,
      x: coords.x,
      y: coords.y,
    };
  });

  readonly mapMarkers = computed<MapProviderMarker[]>(() => {
    const list = this.sortedOffers();
    const req = this.request();
    const area = req?.address.area ?? 'Victoria Island';
    const offsets = [
      {dx: -8, dy: -8},
      {dx: 10, dy: -6},
      {dx: -11, dy: 9},
      {dx: 11, dy: 8},
    ];
    return list
      .map((off, idx) => {
        const prov = this.store.getProvider(off.providerId);
        if (!prov) return null;
        const base = coordsForArea(prov.facilityAddress.area || area);
        const shift = offsets[idx % offsets.length];
        const dist = this.offerDistance(off.distanceKm, prov.id, area);
        return {
          id: off.id,
          name: prov.name,
          initials: prov.initials,
          priceLabel: this.store.formatNgn(off.proposedPrice),
          distanceLabel: dist ? `${dist} km` : undefined,
          area: prov.facilityAddress.area,
          x: Math.min(90, Math.max(10, base.x + shift.dx)),
          y: Math.min(82, Math.max(12, base.y + shift.dy)),
          selected: this.selectedOfferId() === off.id,
        } as MapProviderMarker;
      })
      .filter((m): m is MapProviderMarker => m !== null);
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
      this.selectedOfferId.set(null);
      this.refreshError.set(null);
    });
  }

  offerDistance(offerKm: number | undefined, providerId: string, area: string): number | null {
    if (typeof offerKm === 'number' && offerKm > 0) return offerKm;
    return this.distanceFor(providerId, area);
  }

  distanceFor(providerId: string, area: string): number | null {
    const prov = this.store.getProvider(providerId);
    const val = prov?.distanceByArea[area];
    return typeof val === 'number' ? val : null;
  }

  async refreshMatches(): Promise<void> {
    this.refreshError.set(null);
    this.refreshing.set(true);
    try {
      const res = await this.store.refreshOrderMatchesWithCustomerApi(this.requestId());
      if (!res.ok) {
        this.refreshError.set(res.error ?? 'Unable to refresh provider matches.');
      }
    } finally {
      this.refreshing.set(false);
    }
  }

  itemVariationText(item: SelectedOrderItem): string {
    const svc = this.store.getService(item.serviceId);
    const breakdown = getVariationBreakdown(item, svc?.variationGroup);
    return breakdown.map((b) => `${b.label}: ${b.quantity}`).join(', ');
  }

  onMarkerSelected(offerId: string): void {
    this.selectedOfferId.set(offerId);
  }

  goHome(): void {
    this.router.navigateByUrl('/');
  }
}
