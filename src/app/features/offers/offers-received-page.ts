import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-offers-received-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-12">
      <app-vokko-header
        title="Offers received"
        [subtitle]="request()?.serviceName ?? 'Service request'"
        backRoute="/bookings"
      />

      <main class="max-w-4xl mx-auto px-5 lg:px-8 py-5 space-y-5">
        @if (request(); as req) {
          <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-center justify-between gap-4">
            <div class="min-w-0">
              <p class="text-[12px] font-semibold text-[#75827C] tabular-nums">
                {{ req.reference }} · {{ req.scheduledDate }} · {{ req.scheduledSlot }}
                @if (req.bookingMode === 'instant') {
                  <span class="text-[#C78316]"> · Instant Service</span>
                }
              </p>
              <h2 class="text-[16px] font-bold text-[#17211D] mt-0.5">{{ req.serviceName }}</h2>
              <p class="text-[13px] text-[#75827C] truncate">{{ req.address.area }}, {{ req.address.city }}</p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-[11px] font-semibold text-[#75827C]">Your budget</p>
              <p class="text-[17px] font-bold text-[#087F5B] tabular-nums">
                {{ store.formatNgn(req.budgetAmount) }}
              </p>
            </div>
          </section>

          <div class="flex items-center justify-between gap-3">
            <p class="text-[14px] font-semibold text-[#17211D] tabular-nums">
              {{ sortedOffers().length }} {{ sortedOffers().length === 1 ? 'offer' : 'offers' }}
            </p>
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                (click)="sortBy.set('recommended')"
                class="h-9 px-3.5 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                [class]="
                  sortBy() === 'recommended'
                    ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                    : 'bg-white border-[#E8EEEB] text-[#75827C]'
                "
              >
                Recommended
              </button>
              <button
                type="button"
                (click)="sortBy.set('lowest_price')"
                class="h-9 px-3.5 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                [class]="
                  sortBy() === 'lowest_price'
                    ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                    : 'bg-white border-[#E8EEEB] text-[#75827C]'
                "
              >
                Lowest price
              </button>
              <button
                type="button"
                (click)="sortBy.set('highest_rating')"
                class="h-9 px-3.5 rounded-full text-[12px] font-semibold border whitespace-nowrap"
                [class]="
                  sortBy() === 'highest_rating'
                    ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                    : 'bg-white border-[#E8EEEB] text-[#75827C]'
                "
              >
                Highest rating
              </button>
            </div>
          </div>

          <div class="space-y-3.5">
            @for (offer of sortedOffers(); track offer.id) {
              @if (store.getProvider(offer.providerId); as prov) {
                <article
                  class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 shadow-[0_2px_8px_rgba(23,33,29,0.04)] space-y-3.5"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <div
                        class="w-12 h-12 rounded-[12px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[15px] text-[#087F5B] shrink-0"
                        [style.background-color]="prov.brandTint"
                      >
                        {{ prov.initials }}
                      </div>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                          <h3 class="text-[16px] font-semibold text-[#17211D] truncate">
                            {{ prov.name }}
                          </h3>
                          @if (prov.verified) {
                            <mat-icon class="!text-[16px] !w-4 !h-4 text-[#087F5B] shrink-0">
                              verified
                            </mat-icon>
                          }
                        </div>
                        <p class="text-[13px] text-[#75827C] tabular-nums flex items-center gap-1.5">
                          <span class="inline-flex items-center gap-0.5 text-[#17211D] font-semibold">
                            <mat-icon class="!text-[14px] !w-[14px] !h-[14px] text-[#C78316]">star</mat-icon>
                            {{ prov.rating.toFixed(1) }}
                          </span>
                          <span>({{ prov.reviewCount }})</span>
                          <span aria-hidden="true">·</span>
                          <span class="truncate">{{ offer.availabilityLabel }}</span>
                        </p>
                      </div>
                    </div>

                    <div class="text-right shrink-0">
                      <p class="text-[19px] font-extrabold text-[#17211D] tabular-nums">
                        {{ store.formatNgn(offer.proposedPrice) }}
                      </p>
                      <p class="text-[11px] font-medium text-[#087F5B]">
                        {{ offer.proposedPrice <= req.budgetAmount ? 'Within budget' : 'Above budget' }}
                      </p>
                    </div>
                  </div>

                  <p class="text-[14px] text-[#75827C] leading-relaxed bg-[#F8FAF9] rounded-[12px] p-3">
                    "{{ offer.message }}"
                  </p>

                  <div class="flex items-center justify-between gap-3 pt-1">
                    <span class="text-[12px] text-[#75827C]">Sent {{ offer.createdAt }}</span>
                    <a
                      [routerLink]="['/requests', req.id, 'offers', offer.id]"
                      class="min-h-[44px] px-5 rounded-[12px] bg-[#087F5B] hover:bg-[#066447] text-white text-[14px] font-semibold inline-flex items-center justify-center transition-colors whitespace-nowrap"
                    >
                      View offer
                    </a>
                  </div>
                </article>
              }
            } @empty {
              <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-8 text-center space-y-2">
                <mat-icon class="!text-[44px] !w-11 !h-11 text-[#A0AAA5]">inbox</mat-icon>
                <h3 class="text-[17px] font-semibold text-[#17211D]">No offers yet</h3>
                <p class="text-[14px] text-[#75827C]">
                  Professionals in your area are reviewing your request.
                </p>
              </div>
            }
          </div>
        } @else {
          <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-8 text-center">
            <p class="text-[15px] text-[#75827C]">Request not found.</p>
            <button
              type="button"
              (click)="goHome()"
              class="mt-4 h-12 px-5 rounded-[12px] bg-[#087F5B] text-white text-[14px] font-semibold"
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

  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly sortBy = signal<'recommended' | 'lowest_price' | 'highest_rating'>('recommended');

  readonly request = computed(() => this.store.getRequest(this.requestId()));

  readonly sortedOffers = computed(() => {
    const list = this.store
      .getOffersForRequest(this.requestId())
      .filter((o) => o.status !== 'declined');
    const sort = this.sortBy();
    if (sort === 'lowest_price') {
      return [...list].sort((a, b) => a.proposedPrice - b.proposedPrice);
    }
    if (sort === 'highest_rating') {
      return [...list].sort((a, b) => {
        const ra = this.store.getProvider(a.providerId)?.rating ?? 0;
        const rb = this.store.getProvider(b.providerId)?.rating ?? 0;
        return rb - ra;
      });
    }
    return list;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.requestId.set(p.get('requestId') ?? '');
    });
  }

  goHome(): void {
    this.router.navigateByUrl('/');
  }
}
