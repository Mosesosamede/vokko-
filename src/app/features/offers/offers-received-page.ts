import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {getVariationBreakdown} from '../../core/catalogue-variations';
import {SelectedOrderItem, ServiceOffer} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';
import {MapPin, MapProviderMarker, VokkoMap} from '../../shared/vokko-map';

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
          <section class="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 items-start">
            <div class="lg:sticky lg:top-20 space-y-2.5">
              <app-vokko-map
                mode="discovery"
                [pickupPin]="pickupPin()"
                [providers]="mapMarkers()"
                (providerSelected)="onMarkerSelected($event)"
                containerClass="h-[250px] sm:h-[300px] lg:h-[440px] rounded-[22px] shadow-[0_6px_22px_rgba(17,17,19,0.06)]"
              />
              @if (sortedOffers().length > 0 && mapMarkers().length === 0) {
                <p class="text-[11px] text-[#5E5E64] px-1">
                  Exact provider branch coordinates are not included in this match response; only your pinned pickup location is plotted.
                </p>
              }
              <div class="bg-white border border-[#E6E6DF] rounded-[16px] px-4 py-3 space-y-2">
                <div class="flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-[13px] font-bold text-[#111113] truncate">{{ req.serviceName }}</p>
                    <p class="text-[12px] text-[#5E5E64] truncate tabular-nums">
                      {{ req.bookingMode === 'instant' ? 'Instant booking' : 'Scheduled' }} · {{ req.scheduledDate }} · {{ req.scheduledSlot }}
                    </p>
                    <p class="text-[12px] text-[#5E5E64] truncate tabular-nums">
                      Pickup: {{ req.address.formattedAddress || req.address.street }}
                    </p>
                    @if (req.fulfilmentMode === 'pickup_delivery' && req.deliveryAddress) {
                      <p class="text-[12px] text-[#5E5E64] truncate">
                        Return: {{ req.deliveryAddress.id === req.address.id ? 'Same as pickup address' : (req.deliveryAddress.formattedAddress || req.deliveryAddress.street) }}
                      </p>
                    }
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

            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2">
                  <p class="text-[14px] font-bold text-[#111113] tabular-nums">
                    @if (loadingMatches()) {
                      Matching providers...
                    } @else {
                      {{ sortedOffers().length }} {{ sortedOffers().length === 1 ? 'provider' : 'providers' }} matched
                    }
                  </p>
                  @if (req.backendOrderId && store.customerApi.hasLiveSession()) {
                    <button
                      type="button"
                      [disabled]="refreshing() || loadingMatches()"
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

              @if (activeMatchError(); as err) {
                <div class="bg-[#FDECEC] border border-[#F5B7B7] rounded-[14px] p-4 space-y-2.5">
                  <p class="text-[13px] font-semibold text-[#D64545]">{{ err }}</p>
                  @if (req.backendOrderId && store.customerApi.hasLiveSession()) {
                    <button
                      type="button"
                      [disabled]="refreshing()"
                      (click)="refreshMatches()"
                      class="min-h-[36px] px-4 rounded-[10px] bg-white border border-[#F5B7B7] text-[#D64545] text-[12px] font-semibold"
                    >
                      {{ refreshing() ? 'Retrying...' : 'Retry matching' }}
                    </button>
                  }
                </div>
              }

              @if (loadingMatches()) {
                <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-8 text-center space-y-2">
                  <mat-icon class="!text-[36px] !w-9 !h-9 text-[#8A5E00]">hourglass_top</mat-icon>
                  <h3 class="text-[15px] font-semibold text-[#111113]">Checking eligible providers</h3>
                  <p class="text-[13px] text-[#5E5E64]">
                    Matching your order against verified provider availability and rates.
                  </p>
                </div>
              } @else {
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
                            @if (offer.branchName || offer.branchAddress) {
                              <p class="text-[11px] text-[#5E5E64] truncate">
                                {{ offer.branchName || '' }}@if (offer.branchName && offer.branchAddress) { · }{{ offer.branchAddress || '' }}
                              </p>
                            }
                            <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                              @if (offerDistance(offer); as dist) {
                                <span>{{ dist }} km away</span>
                              }
                              @if (prov.rating > 0) {
                                <span>@if (offerDistance(offer)) { · }★ {{ prov.rating.toFixed(1) }}</span>
                              } @else {
                                <span>@if (offerDistance(offer)) { · }No ratings yet</span>
                              }
                            </p>
                            <div class="flex items-center gap-2 flex-wrap mt-0.5">
                              @if (store.isOfferExpired(offer)) {
                                <span class="text-[11px] font-semibold text-[#D64545]">Offer expired</span>
                              } @else if (offer.isAvailable === false) {
                                <span class="text-[11px] font-semibold text-[#C78316]">Currently unavailable</span>
                              } @else if (offer.isAvailable === true) {
                                <span class="text-[11px] font-medium text-[#1A7F4B]">Available</span>
                              }
                              @if (offer.expiresAt && !store.isOfferExpired(offer)) {
                                <span class="text-[11px] text-[#5E5E64] tabular-nums">
                                  Expires {{ formatExpiry(offer.expiresAt) }}
                                </span>
                              }
                            </div>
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
                          @if (typeof offer.deliveryFeeKobo === 'number') {
                            · Delivery {{ store.formatNgn(Math.round(offer.deliveryFeeKobo / 100)) }}
                          } @else if (req.fulfilmentMode === 'pickup_delivery') {
                            · Delivery quoted after booking
                          }
                        </span>
                        @if (store.isOfferExpired(offer)) {
                          <span class="min-h-[38px] px-4 rounded-[12px] bg-[#F3F3EE] text-[#5E5E64] text-[12px] font-semibold inline-flex items-center">
                            Expired
                          </span>
                        } @else if (offer.isAvailable === false) {
                          <span class="min-h-[38px] px-4 rounded-[12px] bg-[#F3F3EE] text-[#5E5E64] text-[12px] font-semibold inline-flex items-center">
                            Unavailable
                          </span>
                        } @else {
                          <a
                            [routerLink]="['/requests', req.id, 'offers', offer.id]"
                            class="min-h-[42px] px-5 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap"
                          >
                            Select
                          </a>
                        }
                      </div>
                    </article>
                  }
                } @empty {
                  @if (!activeMatchError()) {
                    <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-8 text-center space-y-3">
                      <mat-icon class="!text-[40px] !w-10 !h-10 text-[#919198]">location_searching</mat-icon>
                      <h3 class="text-[16px] font-semibold text-[#111113]">No eligible providers found</h3>
                      <p class="text-[13px] text-[#5E5E64]">
                        @if (req.selectedItems?.length) {
                          No available providers matched all selected items, service area, and schedule. Try refreshing or editing your request.
                        } @else {
                          No available providers matched your area, schedule, or request details. Try refreshing or editing your request.
                        }
                      </p>
                      <div class="flex items-center justify-center gap-2 pt-1">
                        @if (req.backendOrderId && store.customerApi.hasLiveSession()) {
                          <button
                            type="button"
                            [disabled]="refreshing()"
                            (click)="refreshMatches()"
                            class="min-h-[40px] px-4 rounded-[11px] bg-[#F5B800] text-black text-[13px] font-semibold"
                          >
                            {{ refreshing() ? 'Refreshing...' : 'Refresh matches' }}
                          </button>
                        }
                        <a
                          routerLink="/book"
                          class="min-h-[40px] px-4 rounded-[11px] border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold inline-flex items-center"
                        >
                          Edit request
                        </a>
                      </div>
                    </div>
                  }
                }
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
  readonly loadingMatches = signal(false);
  readonly refreshing = signal(false);
  readonly refreshError = signal<string | null>(null);

  readonly request = computed(() => this.store.getRequest(this.requestId()));

  readonly activeMatchError = computed(
    () => this.refreshError() ?? (this.request()?.matchStatus === 'error' ? this.request()?.matchError ?? 'Unable to load eligible providers.' : null),
  );

  readonly sortedOffers = computed(() => {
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
    if (sort === 'nearest') {
      return [...list].sort((a, b) => {
        const da = this.offerDistance(a) ?? Number.MAX_SAFE_INTEGER;
        const db = this.offerDistance(b) ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }
    return [...list].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
  });

  displayPrice(offer: Pick<ServiceOffer, 'proposedPrice' | 'estimatedTotalKobo' | 'subtotalKobo'>): number {
    if (typeof offer.estimatedTotalKobo === 'number' && offer.estimatedTotalKobo > 0) {
      return Math.round(offer.estimatedTotalKobo / 100);
    }
    if (typeof offer.subtotalKobo === 'number' && offer.subtotalKobo > 0) {
      return Math.round(offer.subtotalKobo / 100);
    }
    return offer.proposedPrice;
  }

  readonly pickupPin = computed<MapPin>(() => {
    const addr = this.request()?.address;
    return {
      label: addr?.label || 'Pickup',
      area: addr?.area || '',
      x: 50,
      y: 50,
      latitude: addr?.latitude,
      longitude: addr?.longitude,
    };
  });

  readonly mapMarkers = computed<MapProviderMarker[]>(() => {
    return this.sortedOffers()
      .map((off) => {
        const prov = this.store.getProvider(off.providerId);
        if (!prov) return null;
        if (
          typeof off.branchLatitude !== 'number' ||
          !Number.isFinite(off.branchLatitude) ||
          typeof off.branchLongitude !== 'number' ||
          !Number.isFinite(off.branchLongitude)
        ) {
          return null;
        }
        const dist = this.offerDistance(off);
        return {
          id: off.id,
          name: prov.name,
          initials: prov.initials,
          priceLabel: this.store.formatNgn(this.displayPrice(off)),
          distanceLabel: dist !== null ? `${dist} km` : undefined,
          area: off.branchName ?? off.branchAddress ?? '',
          x: 50,
          y: 50,
          latitude: off.branchLatitude,
          longitude: off.branchLongitude,
          selected: this.selectedOfferId() === off.id,
        } as MapProviderMarker;
      })
      .filter((m): m is MapProviderMarker => m !== null);
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      const id = p.get('requestId') ?? '';
      this.requestId.set(id);
      this.selectedOfferId.set(null);
      this.refreshError.set(null);
      const req = this.store.getRequest(id);
      if (
        req?.backendOrderId &&
        this.store.customerApi.hasLiveSession() &&
        !req.matchStatus &&
        this.store.getOffersForRequest(id).length === 0
      ) {
        void this.loadMatches(id);
      }
    });
  }

  offerDistance(offer: Pick<ServiceOffer, 'distanceKm'>): number | null {
    return typeof offer.distanceKm === 'number' && Number.isFinite(offer.distanceKm)
      ? offer.distanceKm
      : null;
  }

  formatExpiry(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  }

  async loadMatches(requestId: string): Promise<void> {
    this.refreshError.set(null);
    this.loadingMatches.set(true);
    try {
      const res = await this.store.loadOrderMatchesWithCustomerApi(requestId);
      if (!res.ok) {
        this.refreshError.set(res.error ?? 'Unable to load eligible providers.');
      }
    } finally {
      this.loadingMatches.set(false);
    }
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
