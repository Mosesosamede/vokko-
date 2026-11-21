import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-offer-accepted-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#F8FAF9] px-5 py-10 flex flex-col items-center justify-center">
      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <div class="w-full max-w-md bg-white border border-[#E8EEEB] rounded-[24px] p-6 space-y-6 shadow-[0_8px_24px_rgba(23,33,29,0.06)]">
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#E9F7EF] text-[#16834A] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">check_circle</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Your provider is confirmed.</h1>
              <p class="text-[14px] text-[#75827C] tabular-nums">
                Booking reference {{ bk.reference }}
              </p>
            </div>

            <div class="p-4 rounded-[16px] bg-[#F8FAF9] border border-[#E8EEEB] flex items-center gap-3.5">
              <div
                class="w-12 h-12 rounded-[12px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[15px] text-[#087F5B] shrink-0"
                [style.background-color]="prov.brandTint"
              >
                {{ prov.initials }}
              </div>
              <div class="min-w-0">
                <p class="text-[16px] font-semibold text-[#17211D] truncate">{{ prov.name }}</p>
                <p class="text-[13px] text-[#75827C]">{{ bk.serviceName }}</p>
              </div>
            </div>

            <div class="space-y-2.5 text-[14px]">
              <div class="flex items-center justify-between">
                <span class="text-[#75827C]">Service fee</span>
                <span class="font-semibold text-[#17211D] tabular-nums">
                  {{ store.formatNgn(bk.agreedPrice) }}
                </span>
              </div>
              @if (bk.pickupDeliveryIncluded || store.isLaundryCategory(bk.categoryId)) {
                <div class="flex items-center justify-between">
                  <span class="text-[#75827C]">Pickup fee</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(bk.pickupFee) }}
                  </span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-[#75827C]">Delivery fee</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(bk.deliveryFee) }}
                  </span>
                </div>
              }
              <div class="flex items-center justify-between">
                <span class="text-[#75827C]">Platform charge</span>
                <span class="font-semibold text-[#17211D] tabular-nums">
                  {{ store.formatNgn(bk.platformFee) }}
                </span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[#75827C]">No-show fee policy</span>
                <span class="text-[13px] font-medium text-[#75827C] tabular-nums">
                  {{ store.formatNgn(bk.noShowFee) }} if unavailable
                </span>
              </div>
              <div class="pt-2 border-t border-[#E8EEEB] flex items-center justify-between">
                <span class="font-bold text-[#17211D]">Total payable</span>
                <span class="font-extrabold text-[#087F5B] tabular-nums">
                  {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <span class="text-[#75827C]">Service date</span>
                <span class="font-semibold text-[#17211D] tabular-nums">
                  {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
                </span>
              </div>
              <div class="flex items-start justify-between gap-4">
                <span class="text-[#75827C] shrink-0">Location</span>
                <span class="font-semibold text-[#17211D] text-right">
                  {{ bk.address.street }}, {{ bk.address.area }}
                </span>
              </div>
            </div>

            <div class="space-y-2.5 pt-2">
              @if (bk.paymentStatus !== 'paid') {
                <a
                  [routerLink]="['/checkout', bk.id]"
                  class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold flex items-center justify-center transition-colors tabular-nums"
                >
                  Pay {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </a>
              }
              <div class="grid grid-cols-2 gap-2.5">
                <a
                  [routerLink]="['/bookings', bk.id, 'chat']"
                  class="h-[48px] rounded-[14px] bg-[#E6F4EF] text-[#087F5B] text-[14px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chat</mat-icon>
                  <span>In-app chat</span>
                </a>
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="h-[48px] rounded-[14px] bg-white border border-[#E8EEEB] text-[#17211D] text-[14px] font-semibold flex items-center justify-center transition-colors"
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
