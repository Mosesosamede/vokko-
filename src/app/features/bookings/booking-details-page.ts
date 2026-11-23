import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {LogisticsTrackingSection} from '../../shared/logistics-tracking-section';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-booking-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, ProviderCallModal, LogisticsTrackingSection],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-16">
      <app-vokko-header
        title="Booking details"
        [subtitle]="booking()?.reference ?? ''"
        backRoute="/bookings"
      />

      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <main class="max-w-3xl mx-auto px-5 py-5 space-y-5">
            <!-- Status & Service Banner -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="text-[12px] font-semibold text-[#75827C] tabular-nums">
                    {{ bk.reference }} · Created {{ bk.createdAt }}
                    @if (bk.bookingMode === 'instant') {
                      <span class="text-[#C78316]"> · Instant Service</span>
                    }
                  </p>
                  <h2 class="text-[20px] font-bold text-[#17211D] mt-0.5">{{ bk.serviceName }}</h2>
                </div>
                <span class="text-[13px] font-bold text-[#087F5B] capitalize">
                  {{ bk.status.replace('_', ' ') }}
                </span>
              </div>

              @if (bk.status === 'active' || bk.status === 'upcoming') {
                <a
                  [routerLink]="['/bookings', bk.id, 'progress']"
                  class="w-full h-[48px] rounded-[12px] bg-[#E6F4EF] hover:bg-[#B7E4D4]/60 text-[#087F5B] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">timeline</mat-icon>
                  <span>Track live job progress</span>
                </a>
              }

              @if (bk.status === 'awaiting_confirmation') {
                <a
                  [routerLink]="['/bookings', bk.id, 'complete']"
                  class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold flex items-center justify-center gap-2"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">task_alt</mat-icon>
                  <span>Confirm service completion</span>
                </a>
              }

              @if (bk.status === 'completed' && !bk.reviewed) {
                <a
                  [routerLink]="['/bookings', bk.id, 'review']"
                  class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold flex items-center justify-center gap-2"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">star</mat-icon>
                  <span>Rate your experience</span>
                </a>
              }
            </section>

            <!-- Provider Card + Call & In-App Chat -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
              <a
                [routerLink]="['/providers', prov.id]"
                class="flex items-center justify-between gap-3 group"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-12 h-12 rounded-[12px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[15px] text-[#087F5B] shrink-0"
                    [style.background-color]="prov.brandTint"
                  >
                    {{ prov.initials }}
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <p class="text-[16px] font-semibold text-[#17211D] group-hover:text-[#087F5B] truncate">
                        {{ prov.name }}
                      </p>
                      @if (prov.verified) {
                        <mat-icon class="!text-[16px] !w-4 !h-4 text-[#087F5B]">verified</mat-icon>
                      }
                    </div>
                    <p class="text-[13px] text-[#75827C] tabular-nums">
                      ★ {{ prov.rating.toFixed(1) }} · {{ prov.mainCategoryName }}
                    </p>
                  </div>
                </div>
                <mat-icon class="text-[#A0AAA5]">chevron_right</mat-icon>
              </a>

              <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E8EEEB]">
                <a
                  [routerLink]="['/bookings', bk.id, 'chat']"
                  class="h-[46px] rounded-[12px] bg-[#E6F4EF] hover:bg-[#B7E4D4]/70 text-[#087F5B] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chat</mat-icon>
                  <span>In-app chat</span>
                </a>
                <button
                  type="button"
                  (click)="showCallModal.set(true)"
                  class="h-[46px] rounded-[12px] bg-white hover:bg-[#F8FAF9] border border-[#DCE8E2] text-[#17211D] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B]">call</mat-icon>
                  <span>Call provider</span>
                </button>
              </div>
            </section>

            <!-- Schedule & Location -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-4">
              <div class="flex items-start gap-3">
                <mat-icon class="text-[#087F5B] mt-0.5">calendar_today</mat-icon>
                <div>
                  <p class="text-[12px] font-semibold text-[#75827C]">Schedule</p>
                  <p class="text-[15px] font-semibold text-[#17211D] tabular-nums">
                    {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
                  </p>
                </div>
              </div>
              <div class="h-px bg-[#E8EEEB]"></div>
              <div class="flex items-start gap-3">
                <mat-icon class="text-[#087F5B] mt-0.5">location_on</mat-icon>
                <div>
                  <p class="text-[12px] font-semibold text-[#75827C]">Service location</p>
                  <p class="text-[15px] font-semibold text-[#17211D]">
                    {{ bk.address.label }} · {{ bk.address.area }}
                  </p>
                  <p class="text-[13px] text-[#75827C]">{{ bk.address.street }}, {{ bk.address.city }}</p>
                </div>
              </div>
              @if (store.isLaundryCategory(bk.categoryId) || bk.pickupDeliveryIncluded) {
                <div class="h-px bg-[#E8EEEB]"></div>
                <div class="flex items-start gap-3">
                  <mat-icon class="text-[#087F5B] mt-0.5">local_shipping</mat-icon>
                  <div class="flex-1">
                    <p class="text-[12px] font-semibold text-[#75827C]">Pickup & delivery</p>
                    <p class="text-[14px] font-semibold text-[#17211D]">
                      {{
                        bk.pickupDeliveryIncluded
                          ? 'Doorstep pickup & return delivery included'
                          : 'Customer drop-off / self-collection'
                      }}
                    </p>
                    @if (bk.deliveryRecipient; as alt) {
                      <p class="text-[12px] text-[#087F5B] mt-0.5 font-medium">
                        Return recipient: {{ alt.fullName }} · {{ alt.phone }}
                      </p>
                    }
                  </div>
                </div>
              }
            </section>

            <!-- Two-Leg Logistics Tracking Section (visible for eligible bookings) -->
            <app-logistics-tracking-section [booking]="bk" [provider]="prov" />

            <!-- Payment Summary -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-[16px] font-semibold text-[#17211D]">Payment & fee summary</h3>
                <span
                  class="text-[13px] font-semibold capitalize"
                  [class]="bk.paymentStatus === 'paid' ? 'text-[#16834A]' : 'text-[#C78316]'"
                >
                  {{ bk.paymentStatus === 'paid' ? 'Paid' : bk.paymentStatus }}
                </span>
              </div>

              <div class="space-y-2 text-[14px]">
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Service fee</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(bk.agreedPrice) }}
                  </span>
                </div>

                @if (bk.pickupDeliveryIncluded || store.isLaundryCategory(bk.categoryId)) {
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Pickup fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">
                      {{ store.formatNgn(bk.pickupFee) }}
                    </span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Delivery fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">
                      {{ store.formatNgn(bk.deliveryFee) }}
                    </span>
                  </div>
                }

                <div class="flex justify-between">
                  <span class="text-[#75827C]">Platform charge (platform fee)</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(bk.platformFee) }}
                  </span>
                </div>

                <div class="flex justify-between items-start gap-3">
                  <div>
                    <span class="text-[#75827C]">No-show fee</span>
                    <p class="text-[11px] text-[#A0AAA5]">
                      {{ store.formatNgn(bk.noShowFee) }} policy if unavailable at arrival/pickup
                    </p>
                  </div>
                  <span
                    class="font-semibold tabular-nums shrink-0"
                    [class]="bk.noShowFeeApplied > 0 ? 'text-[#C78316]' : 'text-[#17211D]'"
                  >
                    {{ store.formatNgn(bk.noShowFeeApplied) }}
                  </span>
                </div>

                <div class="pt-2 border-t border-[#E8EEEB] flex justify-between text-[16px] font-bold">
                  <span>Total</span>
                  <span class="tabular-nums">{{ store.formatNgn(store.getBookingTotal(bk)) }}</span>
                </div>
              </div>

              @if (bk.paymentStatus === 'pending' || bk.paymentStatus === 'failed') {
                <a
                  [routerLink]="['/checkout', bk.id]"
                  class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold flex items-center justify-center mt-2 tabular-nums"
                >
                  Pay {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </a>
              }
            </section>

            <!-- Timeline snapshot -->
            <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-[16px] font-semibold text-[#17211D]">Booking timeline</h3>
                <a
                  [routerLink]="['/bookings', bk.id, 'progress']"
                  class="text-[13px] font-semibold text-[#087F5B]"
                >
                  Full progress
                </a>
              </div>
              <div class="space-y-2.5">
                @for (step of bk.progressSteps; track step.key) {
                  <div class="flex items-center justify-between text-[13px]">
                    <div class="flex items-center gap-2.5">
                      <mat-icon
                        class="!text-[18px] !w-[18px] !h-[18px]"
                        [class]="step.completed ? 'text-[#087F5B]' : 'text-[#DCE8E2]'"
                      >
                        {{ step.completed ? 'check_circle' : 'radio_button_unchecked' }}
                      </mat-icon>
                      <span [class]="step.completed ? 'font-medium text-[#17211D]' : 'text-[#A0AAA5]'">
                        {{ step.label }}
                      </span>
                    </div>
                    <span class="text-[12px] text-[#75827C] tabular-nums">
                      {{ step.timestamp ?? 'Pending' }}
                    </span>
                  </div>
                }
              </div>
            </section>

            <!-- Secondary actions -->
            <div class="flex flex-wrap gap-3">
              @if (bk.status === 'completed') {
                <button
                  type="button"
                  (click)="bookAgain()"
                  class="flex-1 h-[48px] rounded-[14px] bg-[#E6F4EF] text-[#087F5B] text-[14px] font-semibold"
                >
                  Book again
                </button>
              }
              @if (bk.status === 'upcoming') {
                <button
                  type="button"
                  (click)="showCancelConfirm.set(true)"
                  class="flex-1 h-[48px] rounded-[14px] bg-white border border-[#FDECEC] text-[#D64545] text-[14px] font-semibold"
                >
                  Cancel booking
                </button>
              }
            </div>
          </main>

          @if (showCallModal()) {
            <app-provider-call-modal
              [provider]="prov"
              [serviceName]="bk.serviceName"
              [bookingRef]="bk.reference"
              (closed)="showCallModal.set(false)"
            />
          }
        }
      }

      @if (showCancelConfirm()) {
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cancel booking confirmation"
          class="fixed inset-0 z-50 flex items-center justify-center p-5"
        >
          <button
            type="button"
            (click)="showCancelConfirm.set(false)"
            aria-label="Close cancel modal"
            class="fixed inset-0 bg-black/45 cursor-default"
          ></button>
          <div class="relative z-10 w-full max-w-sm bg-white rounded-[24px] p-5 space-y-4">
            <h3 class="text-[18px] font-bold text-[#17211D]">Cancel this booking?</h3>
            <p class="text-[14px] text-[#75827C]">
              Any paid amount will be refunded to your original payment method. Late cancellations inside 2 hours may incur the {{ store.formatNgn(booking()?.noShowFee ?? 2000) }} no-show fee.
            </p>
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="showCancelConfirm.set(false)"
                class="flex-1 h-12 rounded-[12px] border border-[#E8EEEB] text-[#17211D] text-[14px] font-semibold"
              >
                Keep booking
              </button>
              <button
                type="button"
                (click)="confirmCancel()"
                class="flex-1 h-12 rounded-[12px] bg-[#D64545] text-white text-[14px] font-semibold"
              >
                Yes, cancel
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class BookingDetailsPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly showCancelConfirm = signal(false);
  readonly showCallModal = signal(false);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.bookingId.set(p.get('bookingId') ?? '');
    });
  }

  confirmCancel(): void {
    this.store.cancelBooking(this.bookingId());
    this.showCancelConfirm.set(false);
  }

  bookAgain(): void {
    const bk = this.booking();
    if (!bk) return;
    this.store.initBookingDraft({
      categoryId: bk.categoryId,
      serviceId: bk.serviceId,
      providerId: bk.providerId,
    });
    this.router.navigateByUrl('/book?step=2');
  }
}
