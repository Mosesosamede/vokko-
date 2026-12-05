import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-offer-accepted-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#FAFAF7] px-5 py-10 flex flex-col items-center justify-center">
      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <div class="w-full max-w-md bg-white border border-[#E6E6DF] rounded-[24px] p-6 space-y-6 shadow-[0_8px_24px_rgba(17,17,19,0.06)]">
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FEF9E2] text-[#16834A] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">check_circle</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#111113]">Your provider is confirmed.</h1>
              <p class="text-[14px] text-[#5E5E64] tabular-nums">
                Booking reference {{ bk.reference }}
              </p>
            </div>

            <div class="p-4 rounded-[16px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center gap-3.5">
              <div
                class="w-12 h-12 rounded-[12px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[15px] text-[#8A5E00] shrink-0"
                [style.background-color]="prov.brandTint"
              >
                {{ prov.initials }}
              </div>
              <div class="min-w-0">
                <p class="text-[16px] font-semibold text-[#111113] truncate">{{ prov.name }}</p>
                <p class="text-[13px] text-[#5E5E64]">{{ bk.serviceName }}</p>
              </div>
            </div>

            <div class="space-y-2.5 text-[14px]">
              <div class="flex items-center justify-between">
                <span class="text-[#5E5E64]">Service fee</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  {{ store.formatNgn(bk.agreedPrice) }}
                </span>
              </div>
              @if (bk.pickupDeliveryIncluded || store.isLaundryCategory(bk.categoryId)) {
                <div class="flex items-center justify-between">
                  <span class="text-[#5E5E64]">Pickup fee</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    {{ store.formatNgn(bk.pickupFee) }}
                  </span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-[#5E5E64]">Delivery fee</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    {{ store.formatNgn(bk.deliveryFee) }}
                  </span>
                </div>
              }
              <div class="flex items-center justify-between">
                <span class="text-[#5E5E64]">Platform charge</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  {{ store.formatNgn(bk.platformFee) }}
                </span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[#5E5E64]">No-show fee policy</span>
                <span class="text-[13px] font-medium text-[#5E5E64] tabular-nums">
                  {{ store.formatNgn(bk.noShowFee) }} if unavailable
                </span>
              </div>
              <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-between">
                <span class="font-bold text-[#111113]">Total payable</span>
                <span class="font-extrabold text-[#8A5E00] tabular-nums">
                  {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <span class="text-[#5E5E64]">Service date</span>
                <span class="font-semibold text-[#111113] tabular-nums">
                  {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
                </span>
              </div>
              <div class="flex items-start justify-between gap-4">
                <span class="text-[#5E5E64] shrink-0">Location</span>
                <span class="font-semibold text-[#111113] text-right">
                  {{ bk.address.street }}, {{ bk.address.area }}
                </span>
              </div>
            </div>

            <div class="space-y-2.5 pt-2">
              @if (bk.paymentStatus !== 'paid') {
                <a
                  [routerLink]="['/checkout', bk.id]"
                  class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center transition-colors tabular-nums"
                >
                  Pay {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </a>
              }
              <div class="grid grid-cols-2 gap-2.5">
                <a
                  [routerLink]="['/bookings', bk.id, 'chat']"
                  class="h-[48px] rounded-[14px] bg-[#FEF6D8] text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chat</mat-icon>
                  <span>In-app chat</span>
                </a>
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="h-[48px] rounded-[14px] bg-white border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold flex items-center justify-center transition-colors"
                >
                  View booking
                </a>
              </div>
            </div>
          </div>
        }
      }
    </main>
  `,
})
export class OfferAcceptedPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });
}
