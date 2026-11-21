import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-payment-result-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#F8FAF9] px-5 py-10 flex items-center justify-center">
      @if (booking(); as bk) {
        <div class="w-full max-w-md bg-white border border-[#E8EEEB] rounded-[24px] p-6 space-y-6 shadow-[0_8px_24px_rgba(23,33,29,0.06)]">
          @if (isSuccess()) {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#E9F7EF] text-[#16834A] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">check_circle</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Payment confirmed</h1>
              <p class="text-[14px] text-[#75827C]">
                Your payment for {{ bk.serviceName }} was processed successfully.
              </p>
            </div>

            <div class="bg-[#F8FAF9] border border-[#E8EEEB] rounded-[16px] p-4 space-y-2 text-[14px]">
              <div class="flex justify-between">
                <span class="text-[#75827C]">Transaction reference</span>
                <span class="font-semibold text-[#17211D] tabular-nums">{{ txnRef() }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[#75827C]">Booking reference</span>
                <span class="font-semibold text-[#17211D] tabular-nums">{{ bk.reference }}</span>
              </div>
              <div class="pt-2 border-t border-[#E8EEEB] space-y-1.5">
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Service fee</span>
                  <span class="font-medium text-[#17211D] tabular-nums">{{ store.formatNgn(bk.agreedPrice) }}</span>
                </div>
                @if (bk.pickupFee > 0 || bk.deliveryFee > 0) {
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Pickup fee</span>
                    <span class="font-medium text-[#17211D] tabular-nums">{{ store.formatNgn(bk.pickupFee) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Delivery fee</span>
                    <span class="font-medium text-[#17211D] tabular-nums">{{ store.formatNgn(bk.deliveryFee) }}</span>
                  </div>
                }
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Platform charge</span>
                  <span class="font-medium text-[#17211D] tabular-nums">{{ store.formatNgn(bk.platformFee) }}</span>
                </div>
                @if (bk.noShowFeeApplied > 0) {
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">No-show fee</span>
                    <span class="font-medium text-[#17211D] tabular-nums">{{ store.formatNgn(bk.noShowFeeApplied) }}</span>
                  </div>
                }
              </div>
              <div class="pt-2 border-t border-[#E8EEEB] flex justify-between">
                <span class="font-semibold text-[#17211D]">Amount paid</span>
                <span class="font-bold text-[#087F5B] tabular-nums">
                  {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </span>
              </div>
            </div>

            <div class="space-y-2.5">
              <a
                [routerLink]="['/bookings', bk.id]"
                class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold flex items-center justify-center"
              >
                View booking
              </a>
              <a
                [routerLink]="['/bookings', bk.id, 'chat']"
                class="w-full h-[48px] rounded-[14px] bg-[#E6F4EF] text-[#087F5B] text-[14px] font-semibold flex items-center justify-center gap-2"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chat</mat-icon>
                <span>Chat with provider</span>
              </a>
            </div>
          } @else {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FDECEC] text-[#D64545] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">error_outline</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Payment unsuccessful</h1>
              <p class="text-[14px] text-[#75827C]">
                Your card issuer declined the authorization. No charges were captured.
              </p>
            </div>

            <div class="space-y-2.5 pt-2">
              <a
                [routerLink]="['/checkout', bk.id]"
                class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold flex items-center justify-center"
              >
                Retry payment
              </a>
              <a
                routerLink="/payments/methods"
                class="w-full h-[52px] rounded-[14px] bg-[#E6F4EF] text-[#087F5B] text-[15px] font-semibold flex items-center justify-center"
              >
                Change payment method
              </a>
              <a
                [routerLink]="['/bookings', bk.id]"
                class="w-full min-h-[44px] text-[14px] font-semibold text-[#75827C] flex items-center justify-center"
              >
                Return to booking
              </a>
            </div>
          }
        </div>
      }
    </main>
  `,
})
export class PaymentResultPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly isSuccess = signal(
    this.route.snapshot.queryParamMap.get('status') !== 'failed',
  );
  readonly txnRef = signal(
    this.route.snapshot.queryParamMap.get('ref') ?? 'TXN-9024-VK',
  );

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
}
