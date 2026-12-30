import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-booking-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoHeader, ProviderCallModal],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <app-vokko-header
        title="Booking details"
        [subtitle]="booking()?.reference ?? ''"
        backRoute="/bookings"
      />

      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <main class="max-w-3xl mx-auto px-5 py-5 space-y-5">
            <!-- Status & Service Banner -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="text-[12px] font-semibold text-[#5E5E64] tabular-nums">
                    {{ bk.reference }} · Created {{ bk.createdAt }}
                    @if (bk.bookingMode === 'instant') {
                      <span class="text-[#C78316]"> · Instant Service</span>
                    }
                  </p>
                  <h2 class="text-[20px] font-bold text-[#111113] mt-0.5">{{ bk.serviceName }}</h2>
                </div>
                <span class="text-[13px] font-bold text-[#8A5E00] capitalize">
                  {{ (bk.backendStatus || bk.status).replaceAll('_', ' ') }}
                </span>
              </div>

              @if (bk.status === 'active' || bk.status === 'upcoming') {
                <div class="flex flex-col sm:flex-row gap-2.5">
                  @if (bk.pickupDeliveryIncluded) {
                    <a
                      [routerLink]="['/bookings', bk.id, 'track']"
                      class="flex-1 h-[48px] rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">two_wheeler</mat-icon>
                      <span>Track rider</span>
                    </a>
                  }
                  <a
                    [routerLink]="['/bookings', bk.id, 'progress']"
                    class="flex-1 h-[48px] rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/60 text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">timeline</mat-icon>
                    <span>Job progress</span>
                  </a>
                </div>
              }

              @if (bk.status === 'awaiting_confirmation') {
                <a
                  [routerLink]="['/bookings', bk.id, 'complete']"
                  class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">task_alt</mat-icon>
                  <span>Confirm delivery &amp; completion</span>
                </a>
              }

              @if (bk.status === 'completed') {
                <div class="flex flex-col sm:flex-row gap-2.5">
                  <a
                    [routerLink]="['/bookings', bk.id, 'complete']"
                    class="flex-1 h-[48px] rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold flex items-center justify-center gap-2"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">receipt_long</mat-icon>
                    <span>Completed summary</span>
                  </a>
                  @if (!bk.reviewed && !existingReview()) {
                    <a
                      [routerLink]="['/bookings', bk.id, 'review']"
                      class="flex-1 h-[48px] rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold flex items-center justify-center gap-2"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">star</mat-icon>
                      <span>Rate your experience</span>
                    </a>
                  }
                </div>
              }
            </section>

            @if (existingReview(); as rev) {
              <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <p class="text-[14px] font-bold text-[#111113]">Your review</p>
                  <span class="inline-flex items-center gap-1 text-[13px] font-bold text-[#8A5E00] tabular-nums">
                    <mat-icon class="!text-[16px] !w-4 !h-4 text-[#F5B800]">star</mat-icon>
                    {{ rev.rating.toFixed(1) }}
                  </span>
                </div>
                <p class="text-[13px] text-[#47474D] leading-relaxed">{{ rev.comment }}</p>
                @if (rev.dateLabel) {
                  <p class="text-[11px] text-[#5E5E64]">Submitted {{ rev.dateLabel }}</p>
                }
              </section>
            }

            <!-- Provider Card + Call & In-App Chat -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-3">
              <a
                [routerLink]="['/providers', prov.id]"
                class="flex items-center justify-between gap-3 group"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-12 h-12 rounded-[12px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[15px] text-[#8A5E00] shrink-0"
                    [style.background-color]="prov.brandTint"
                  >
                    {{ prov.initials }}
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <p class="text-[16px] font-semibold text-[#111113] group-hover:text-[#8A5E00] truncate">
                        {{ prov.name }}
                      </p>
                      @if (prov.verified) {
                        <mat-icon class="!text-[16px] !w-4 !h-4 text-[#8A5E00]">verified</mat-icon>
                      }
                    </div>
                    <p class="text-[13px] text-[#5E5E64] tabular-nums">
                      ★ {{ prov.rating.toFixed(1) }} · {{ prov.mainCategoryName }}
                    </p>
                  </div>
                </div>
                <mat-icon class="text-[#919198]">chevron_right</mat-icon>
              </a>

              <div class="grid gap-2.5 pt-2 border-t border-[#E6E6DF]" [class]="hasVerifiedPhone(prov.phone) ? 'grid-cols-2' : 'grid-cols-1'">
                <a
                  routerLink="/profile/support"
                  [queryParams]="{bookingRef: bk.reference}"
                  class="h-[46px] rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">support_agent</mat-icon>
                  <span>Booking support</span>
                </a>
                @if (hasVerifiedPhone(prov.phone)) {
                  <button
                    type="button"
                    (click)="showCallModal.set(true)"
                    class="h-[46px] rounded-[12px] bg-white hover:bg-[#FAFAF7] border border-[#E4DFC8] text-[#111113] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">call</mat-icon>
                    <span>Call provider</span>
                  </button>
                }
              </div>
            </section>

            <!-- Schedule & Location -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4">
              <div class="flex items-start gap-3">
                <mat-icon class="text-[#8A5E00] mt-0.5">calendar_today</mat-icon>
                <div>
                  <p class="text-[12px] font-semibold text-[#5E5E64]">Schedule</p>
                  <p class="text-[15px] font-semibold text-[#111113] tabular-nums">
                    {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
                  </p>
                </div>
              </div>
              <div class="h-px bg-[#E6E6DF]"></div>
              <div class="flex items-start gap-3">
                <mat-icon class="text-[#8A5E00] mt-0.5">location_on</mat-icon>
                <div>
                  <p class="text-[12px] font-semibold text-[#5E5E64]">Service location</p>
                  <p class="text-[15px] font-semibold text-[#111113]">
                    {{ bk.address.label }} · {{ bk.address.area }}
                  </p>
                  <p class="text-[13px] text-[#5E5E64]">{{ bk.address.street }}, {{ bk.address.city }}</p>
                </div>
              </div>
              @if (bk.deliveryAddress; as retAddr) {
                <div class="h-px bg-[#E6E6DF]"></div>
                <div class="flex items-start gap-3">
                  <mat-icon class="text-[#8A5E00] mt-0.5">home_pin</mat-icon>
                  <div>
                    <p class="text-[12px] font-semibold text-[#5E5E64]">Return delivery address</p>
                    <p class="text-[15px] font-semibold text-[#111113]">
                      {{ retAddr.label }} · {{ retAddr.area }}
                    </p>
                    <p class="text-[13px] text-[#5E5E64]">
                      {{ retAddr.formattedAddress || (retAddr.street + ', ' + retAddr.city) }}
                    </p>
                  </div>
                </div>
              }
              @if (store.isLaundryCategory(bk.categoryId) || bk.pickupDeliveryIncluded) {
                <div class="h-px bg-[#E6E6DF]"></div>
                <div class="flex items-start gap-3">
                  <mat-icon class="text-[#8A5E00] mt-0.5">local_shipping</mat-icon>
                  <div class="flex-1">
                    <p class="text-[12px] font-semibold text-[#5E5E64]">Pickup &amp; return delivery</p>
                    <p class="text-[14px] font-semibold text-[#111113]">
                      {{
                        bk.pickupDeliveryIncluded
                          ? 'Doorstep pickup & return delivery included'
                          : 'Customer drop-off / self-collection'
                      }}
                    </p>
                    @if (bk.deliveryRecipient; as alt) {
                      <p class="text-[12px] text-[#8A5E00] mt-0.5 font-medium">
                        Return recipient: {{ alt.fullName }} · {{ alt.phone }}
                      </p>
                    }
                  </div>
                </div>
              }
            </section>

            @if (itemRows().length > 0) {
              <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
                <h3 class="text-[16px] font-semibold text-[#111113]">Itemized services</h3>
                <div class="space-y-2 text-[13px]">
                  @for (item of itemRows(); track $index) {
                    <div class="flex items-start justify-between gap-3 pt-2 first:pt-0 border-t first:border-t-0 border-[#E6E6DF]">
                      <div>
                        <p class="font-semibold text-[#111113]">
                          {{ item.name }}
                          <span class="text-[#5E5E64] font-normal">× {{ item.quantity }}</span>
                        </p>
                        @if (item.operation) {
                          <p class="text-[12px] text-[#5E5E64] capitalize">{{ item.operation }}</p>
                        }
                      </div>
                      @if (item.amountNgn !== null) {
                        <span class="font-semibold text-[#111113] tabular-nums shrink-0">
                          {{ store.formatNgn(item.amountNgn) }}
                        </span>
                      }
                    </div>
                  }
                </div>
              </section>
            }

            <!-- Separate Rider Tracking Entry -->
            @if (bk.pickupDeliveryIncluded && bk.status !== 'cancelled') {
              <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-10 h-10 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                    <mat-icon class="!text-[20px] !w-5 !h-5">two_wheeler</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[14px] font-bold text-[#111113]">Rider tracking & pickup confirmation</p>
                    <p class="text-[12px] text-[#5E5E64] truncate">
                      Follow your rider on the dedicated map view
                    </p>
                  </div>
                </div>
                <a
                  [routerLink]="['/bookings', bk.id, 'track']"
                  class="min-h-[42px] px-4 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Track</span>
                  <mat-icon class="!text-[16px] !w-4 !h-4">arrow_forward</mat-icon>
                </a>
              </section>
            }

            <!-- Payment Summary -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-[16px] font-semibold text-[#111113]">Payment & fee summary</h3>
                <span
                  class="text-[13px] font-semibold capitalize"
                  [class]="bk.paymentStatus === 'paid' ? 'text-[#16834A]' : 'text-[#C78316]'"
                >
                  {{ bk.paymentStatus === 'paid' ? 'Paid' : bk.paymentStatus }}
                </span>
              </div>

              <div class="space-y-2 text-[14px]">
                <div class="flex justify-between">
                  <span class="text-[#5E5E64]">Service fee</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    {{ store.formatNgn(bk.agreedPrice) }}
                  </span>
                </div>

                @if (bk.pickupDeliveryIncluded || store.isLaundryCategory(bk.categoryId)) {
                  @if (bk.pickupFeeKobo !== undefined || bk.returnFeeKobo !== undefined) {
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Pickup fee</span>
                      <span class="font-semibold text-[#111113] tabular-nums">
                        {{ store.formatNgn(bk.pickupFee) }}
                      </span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Return delivery fee</span>
                      <span class="font-semibold text-[#111113] tabular-nums">
                        {{ store.formatNgn(bk.deliveryFee) }}
                      </span>
                    </div>
                  } @else {
                    <div class="flex justify-between">
                      <span class="text-[#5E5E64]">Pickup &amp; delivery fee</span>
                      <span class="font-semibold text-[#111113] tabular-nums">
                        @if (bk.deliveryFeeKobo !== undefined && bk.deliveryFeeKobo > 0) {
                          {{ store.formatNgn(Math.round(bk.deliveryFeeKobo / 100)) }}
                        } @else {
                          Pending quote
                        }
                      </span>
                    </div>
                  }
                }

                <div class="flex justify-between">
                  <span class="text-[#5E5E64]">Platform charge (platform fee)</span>
                  <span class="font-semibold text-[#111113] tabular-nums">
                    {{ store.formatNgn(bk.platformFee) }}
                  </span>
                </div>

                <div class="flex justify-between items-start gap-3">
                  <div>
                    <span class="text-[#5E5E64]">No-show fee</span>
                    <p class="text-[11px] text-[#919198]">
                      {{ store.formatNgn(bk.noShowFee) }} policy if unavailable at arrival/pickup
                    </p>
                  </div>
                  <span
                    class="font-semibold tabular-nums shrink-0"
                    [class]="bk.noShowFeeApplied > 0 ? 'text-[#C78316]' : 'text-[#111113]'"
                  >
                    {{ store.formatNgn(bk.noShowFeeApplied) }}
                  </span>
                </div>

                <div class="pt-2 border-t border-[#E6E6DF] flex justify-between text-[16px] font-bold">
                  <span>Total</span>
                  <span class="tabular-nums">{{ store.formatNgn(store.getBookingTotal(bk)) }}</span>
                </div>
              </div>

              @if (unresolvedPaymentRef(); as pendingRef) {
                <a
                  [routerLink]="['/checkout', bk.id, 'result']"
                  [queryParams]="{ref: pendingRef}"
                  class="w-full h-[52px] rounded-[14px] bg-[#111113] hover:bg-black text-white text-[15px] font-semibold flex items-center justify-center mt-2"
                >
                  Verify pending payment status
                </a>
              } @else if (bk.paymentStatus === 'pending' || bk.paymentStatus === 'failed') {
                <a
                  [routerLink]="['/checkout', bk.id]"
                  class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center mt-2 tabular-nums"
                >
                  Pay {{ store.formatNgn(store.getBookingTotal(bk)) }}
                </a>
              }
            </section>

            <!-- Timeline snapshot -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h3 class="text-[16px] font-semibold text-[#111113]">Booking timeline</h3>
                <a
                  [routerLink]="['/bookings', bk.id, 'progress']"
                  class="text-[13px] font-semibold text-[#8A5E00]"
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
                        [class]="step.completed ? 'text-[#8A5E00]' : 'text-[#E4DFC8]'"
                      >
                        {{ step.completed ? 'check_circle' : 'radio_button_unchecked' }}
                      </mat-icon>
                      <span [class]="step.completed ? 'font-medium text-[#111113]' : 'text-[#919198]'">
                        {{ step.label }}
                      </span>
                    </div>
                    <span class="text-[12px] text-[#5E5E64] tabular-nums">
                      {{ step.timestamp ?? 'Pending' }}
                    </span>
                  </div>
                }
              </div>
            </section>

            @if (disputeSuccess()) {
              <div role="status" class="p-3.5 rounded-[14px] bg-[#FEF9E2] text-[#16834A] text-[13px] flex items-center gap-2">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">check_circle</mat-icon>
                <span>{{ disputeSuccess() }}</span>
              </div>
            }

            @if (bookingDisputes().length > 0) {
              <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-[16px] font-semibold text-[#111113]">Submitted disputes</h3>
                  <span class="text-[11px] font-semibold text-[#8A5E00]">Session history</span>
                </div>
                <div class="space-y-2.5">
                  @for (disp of bookingDisputes(); track disp.id) {
                    <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[12px] font-bold text-[#111113] capitalize">
                          {{ disp.reason.replaceAll('_', ' ') }}
                        </span>
                        <span class="text-[11px] font-semibold text-[#8A5E00]">
                          {{ disp.statusLabel }}
                        </span>
                      </div>
                      <p class="text-[13px] text-[#47474D]">{{ disp.description }}</p>
                      <p class="text-[11px] text-[#5E5E64] tabular-nums">
                        Dispute ID: {{ disp.id }} · {{ disp.submittedAt.slice(0, 10) }}
                      </p>
                    </div>
                  }
                </div>
              </section>
            }

            <!-- Secondary actions -->
            <div class="flex flex-wrap gap-3">
              @if (bk.status === 'completed') {
                <button
                  type="button"
                  (click)="bookAgain()"
                  class="flex-1 h-[48px] rounded-[14px] bg-[#FEF6D8] text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">replay</mat-icon>
                  <span>Book again</span>
                </button>
              }
              @if (bk.status !== 'cancelled') {
                <button
                  type="button"
                  (click)="openDisputeModal()"
                  class="flex-1 h-[48px] rounded-[14px] bg-white border border-[#E4DFC8] text-[#111113] text-[14px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#C78316]">gavel</mat-icon>
                  <span>Open dispute</span>
                </button>
              }
              @if (bk.status === 'upcoming') {
                <button
                  type="button"
                  (click)="openCancelModal()"
                  class="flex-1 h-[48px] rounded-[14px] bg-white border border-[#FDECEC] text-[#D64545] text-[14px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">cancel</mat-icon>
                  <span>Cancel booking</span>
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
            <h3 class="text-[18px] font-bold text-[#111113]">Cancel this booking?</h3>
            <p class="text-[14px] text-[#5E5E64]">
              Any paid amount will be refunded to your original payment method. Late cancellations inside 2 hours may incur the {{ store.formatNgn(booking()?.noShowFee ?? 2000) }} no-show fee.
            </p>
            <div>
              <label for="cancel-reason" class="block text-[12px] font-semibold text-[#111113] mb-1">
                Reason for cancellation
              </label>
              <input
                id="cancel-reason"
                type="text"
                [formControl]="cancelReasonControl"
                placeholder="e.g. Schedule changed"
                class="w-full h-[46px] px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
              />
            </div>
            @if (cancelError()) {
              <p class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-2.5">
                {{ cancelError() }}
              </p>
            }
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="showCancelConfirm.set(false)"
                class="flex-1 h-12 rounded-[12px] border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold"
              >
                Keep booking
              </button>
              <button
                type="button"
                [disabled]="cancelling()"
                (click)="confirmCancel()"
                class="flex-1 h-12 rounded-[12px] bg-[#D64545] text-white text-[14px] font-semibold disabled:opacity-60"
              >
                {{ cancelling() ? 'Cancelling...' : 'Yes, cancel' }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (showDisputeModal()) {
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Open booking dispute"
          class="fixed inset-0 z-50 flex items-center justify-center p-5"
        >
          <button
            type="button"
            (click)="showDisputeModal.set(false)"
            aria-label="Close dispute modal"
            class="fixed inset-0 bg-black/45 cursor-default"
          ></button>
          <form
            [formGroup]="disputeForm"
            (ngSubmit)="submitDispute()"
            class="relative z-10 w-full max-w-sm bg-white rounded-[24px] p-5 space-y-4"
          >
            <h3 class="text-[18px] font-bold text-[#111113]">Open a dispute</h3>
            <p class="text-[13px] text-[#5E5E64]">
              Let blimi support review an issue with this booking.
            </p>
            <div>
              <label for="dispute-reason" class="block text-[12px] font-semibold text-[#111113] mb-1">
                Issue category
              </label>
              <select
                id="dispute-reason"
                formControlName="reason"
                class="w-full h-[46px] px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
              >
                @for (opt of disputeCategories; track opt.value) {
                  <option [value]="opt.value">{{ opt.label }}</option>
                }
              </select>
            </div>
            @if (disputeForm.controls.reason.value === 'other') {
              <div>
                <label for="dispute-custom-reason" class="block text-[12px] font-semibold text-[#111113] mb-1">
                  Specify reason
                </label>
                <input
                  id="dispute-custom-reason"
                  type="text"
                  formControlName="customReason"
                  placeholder="Briefly state the issue"
                  class="w-full h-[46px] px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                />
              </div>
            }
            <div>
              <label for="dispute-desc" class="block text-[12px] font-semibold text-[#111113] mb-1">
                Description
              </label>
              <textarea
                id="dispute-desc"
                rows="3"
                formControlName="description"
                placeholder="Describe what happened so support can review your booking."
                class="w-full p-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
              ></textarea>
              <p class="text-[11px] text-[#5E5E64] mt-1">
                File attachments are not supported on the dispute endpoint yet; include all relevant details above.
              </p>
            </div>
            @if (disputeError()) {
              <p role="alert" class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-2.5">
                {{ disputeError() }}
              </p>
            }
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="showDisputeModal.set(false)"
                class="flex-1 h-12 rounded-[12px] border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold"
              >
                Close
              </button>
              <button
                type="submit"
                [disabled]="submittingDispute()"
                class="flex-1 h-12 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold disabled:opacity-60"
              >
                {{ submittingDispute() ? 'Submitting...' : 'Submit dispute' }}
              </button>
            </div>
          </form>
        </div>
      }
    </div>
  `,
})
export class BookingDetailsPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly showCancelConfirm = signal(false);
  readonly cancelling = signal(false);
  readonly cancelError = signal<string | null>(null);
  readonly showCallModal = signal(false);

  readonly showDisputeModal = signal(false);
  readonly submittingDispute = signal(false);
  readonly disputeError = signal<string | null>(null);
  readonly disputeSuccess = signal<string | null>(null);

  readonly cancelReasonControl = new FormControl('Schedule changed', [Validators.required]);

  readonly disputeCategories = [
    {value: 'item_damaged', label: 'Damaged item'},
    {value: 'missing_items', label: 'Missing items'},
    {value: 'service_quality', label: 'Service quality issue'},
    {value: 'late_delivery', label: 'Late or missed pickup / delivery'},
    {value: 'billing_issue', label: 'Billing or charge discrepancy'},
    {value: 'other', label: 'Other issue'},
  ];

  readonly disputeForm = new FormGroup({
    reason: new FormControl('item_damaged', [Validators.required]),
    customReason: new FormControl(''),
    description: new FormControl('', [Validators.required, Validators.minLength(5)]),
  });

  readonly Math = Math;
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });
  readonly bookingDisputes = computed(() => {
    const bk = this.booking();
    const id = bk?.id ?? this.bookingId();
    return this.store.disputes().filter((d) => d.bookingId === id);
  });
  readonly existingReview = computed(() => this.store.getReviewForBooking(this.booking()));
  readonly itemRows = computed(() => {
    const rows = this.booking()?.backendItems ?? [];
    return rows.map((row) => {
      const name = String(row['product_name'] ?? row['name'] ?? row['title'] ?? 'Service item');
      const quantity = Number(row['quantity'] ?? 1) || 1;
      const operation =
        typeof row['service_operation'] === 'string'
          ? row['service_operation'].replaceAll('_', ' ')
          : typeof row['operation'] === 'string'
            ? row['operation'].replaceAll('_', ' ')
            : undefined;
      const totalKobo =
        typeof row['total_price_kobo'] === 'number'
          ? row['total_price_kobo']
          : typeof row['subtotal_kobo'] === 'number'
            ? row['subtotal_kobo']
            : typeof row['unit_price_kobo'] === 'number'
              ? row['unit_price_kobo'] * quantity
              : null;
      return {
        name,
        quantity,
        operation,
        amountNgn: totalKobo !== null ? Math.round(totalKobo / 100) : null,
      };
    });
  });
  readonly unresolvedPaymentRef = computed(() => {
    const bk = this.booking();
    if (!bk || bk.paymentStatus === 'paid') return null;
    const tracker = this.store.getPendingPaymentForBooking(bk.id);
    if (tracker && (tracker.status === 'initiated' || tracker.status === 'pending')) {
      return tracker.reference;
    }
    return null;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      const id = p.get('bookingId') ?? '';
      this.bookingId.set(id);
      if (id) {
        void this.store.refreshBookingFromBackend(id);
        void this.store.refreshReviewsFromBackend();
      }
    });
  }

  ngOnInit(): void {
    const id = this.bookingId();
    if (id) {
      void this.store.refreshBookingFromBackend(id);
      void this.store.refreshReviewsFromBackend();
    }
  }

  openCancelModal(): void {
    this.cancelError.set(null);
    this.showCancelConfirm.set(true);
  }

  async confirmCancel(): Promise<void> {
    this.cancelError.set(null);
    const reason = (this.cancelReasonControl.value ?? '').trim() || 'Customer cancelled booking';
    this.cancelling.set(true);
    try {
      const res = await this.store.cancelBookingWithCustomerApi(this.bookingId(), reason);
      if (!res.ok) {
        this.cancelError.set(res.error ?? 'Unable to cancel booking.');
        return;
      }
      this.showCancelConfirm.set(false);
    } finally {
      this.cancelling.set(false);
    }
  }

  hasVerifiedPhone(phone: string | undefined): boolean {
    return Boolean(phone && phone.trim() && phone.trim() !== '+234 800 000 0000');
  }

  openDisputeModal(): void {
    this.disputeError.set(null);
    this.disputeForm.patchValue({reason: 'item_damaged', customReason: '', description: ''});
    this.showDisputeModal.set(true);
  }

  async submitDispute(): Promise<void> {
    if (this.submittingDispute()) return;
    this.disputeError.set(null);
    if (this.disputeForm.invalid) {
      this.disputeForm.markAllAsTouched();
      this.disputeError.set('Select a category and enter a clear description (min. 5 characters).');
      return;
    }
    const raw = this.disputeForm.getRawValue();
    const resolvedReason =
      raw.reason === 'other'
        ? (raw.customReason ?? '').trim() || 'other'
        : (raw.reason ?? 'item_damaged').trim();
    if (raw.reason === 'other' && !(raw.customReason ?? '').trim()) {
      this.disputeError.set('Please specify your reason when choosing Other.');
      return;
    }

    this.submittingDispute.set(true);
    try {
      const res = await this.store.openDisputeWithCustomerApi(
        this.bookingId(),
        resolvedReason,
        (raw.description ?? '').trim(),
      );
      if (!res.ok) {
        this.disputeError.set(res.error ?? 'Unable to open dispute.');
        return;
      }
      this.disputeForm.reset({reason: 'item_damaged', customReason: '', description: ''});
      this.showDisputeModal.set(false);
      this.disputeSuccess.set(
        res.dispute
          ? `Dispute ${res.dispute.id} submitted for review.`
          : 'Dispute submitted for review.',
      );
    } finally {
      this.submittingDispute.set(false);
    }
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
