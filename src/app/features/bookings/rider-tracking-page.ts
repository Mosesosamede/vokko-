import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {GETCustomerTrackingBookingsBookingIdResponse} from '../../core/customer-api.models';
import {
  CustomerApiService,
  formatApiErrorMessage,
  sanitizeExternalHttpsUrl,
} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';

@Component({
  selector: 'app-rider-tracking-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <header class="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E6E6DF] px-4 py-3">
        <div class="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <a
              [routerLink]="['/bookings', bookingId()]"
              aria-label="Back to booking"
              class="w-10 h-10 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-center text-[#111113] shrink-0"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">arrow_back</mat-icon>
            </a>
            <div class="min-w-0">
              <h1 class="text-[17px] font-bold text-[#111113] truncate">Order tracking</h1>
              <p class="text-[12px] text-[#5E5E64] tabular-nums truncate">
                {{ booking()?.reference || bookingId() }}
              </p>
            </div>
          </div>

          <button
            type="button"
            [disabled]="loading()"
            (click)="loadTracking()"
            class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-semibold text-[#111113] inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <main class="max-w-2xl mx-auto px-4 sm:px-5 py-5 space-y-4">
        @if (loading() && !tracking()) {
          <div class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-2">
            <mat-icon class="!text-[28px] !w-7 !h-7 text-[#8A5E00] animate-spin">progress_activity</mat-icon>
            <p class="text-[14px] text-[#5E5E64]">Loading live tracking from server...</p>
          </div>
        } @else if (errorMsg() && !tracking()) {
          <div class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-3">
            <mat-icon class="!text-[32px] !w-8 !h-8 text-[#8A5E00]">location_off</mat-icon>
            <h2 class="text-[16px] font-bold text-[#111113]">Tracking not available yet</h2>
            <p class="text-[13px] text-[#5E5E64]">{{ errorMsg() }}</p>
            <button
              type="button"
              (click)="loadTracking()"
              class="min-h-[42px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[13px] font-bold"
            >
              Retry
            </button>
          </div>
        }

        @if (tracking(); as tr) {
          <!-- Live Dispatch Status Card -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#5E5E64] uppercase tracking-wide">
                  {{ legLabel(tr.leg) }}
                </p>
                <h2 class="text-[20px] font-bold text-[#111113] mt-0.5 capitalize">
                  {{ statusLabel(tr.status) }}
                </h2>
                <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                  Dispatch Ref: {{ tr.dispatchReference }}
                </p>
              </div>
              <span class="px-3 py-1 rounded-lg bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-bold">
                Live
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] pt-2 border-t border-[#E6E6DF]">
              <div>
                <p class="text-[11px] font-semibold text-[#5E5E64]">Assigned rider</p>
                <p class="font-bold text-[#111113] mt-0.5">{{ tr.riderName || 'Awaiting assignment' }}</p>
              </div>
              <div>
                <p class="text-[11px] font-semibold text-[#5E5E64]">Estimated arrival</p>
                <p class="font-bold text-[#111113] mt-0.5">
                  {{ tr.estimatedDeliveryArrival || tr.estimatedPickupArrival || 'Confirmed by dispatcher' }}
                </p>
              </div>
            </div>

            @if (tr.riderLocation && tr.riderLocation.latitude !== null && tr.riderLocation.longitude !== null) {
              <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[12px] text-[#5E5E64] flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5">
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-[#8A5E00]">my_location</mat-icon>
                  GPS: {{ tr.riderLocation.latitude.toFixed(4) }}, {{ tr.riderLocation.longitude.toFixed(4) }}
                </span>
                @if (tr.riderLocation.updatedAt) {
                  <span>{{ tr.riderLocation.updatedAt }}</span>
                }
              </div>
            }

            <div class="flex flex-wrap gap-2 pt-1">
              @if (tr.callEnabled && tr.callPhoneNumber) {
                <a
                  [href]="'tel:' + tr.callPhoneNumber"
                  class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-bold inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
                  <span>Call rider</span>
                </a>
              }
              @if (safeTrackingUrl(); as url) {
                <a
                  [href]="url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="min-h-[42px] px-4 rounded-[12px] bg-[#111113] text-white text-[13px] font-bold inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">open_in_new</mat-icon>
                  <span>Open live map</span>
                </a>
              }
            </div>
          </section>

          <!-- Customer Pickup / Delivery Confirmation Actions -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
            <h3 class="text-[15px] font-bold text-[#111113]">Confirm handover</h3>
            <p class="text-[12px] text-[#5E5E64]">
              Enter your one-time handover PIN if provided by the rider.
            </p>
            <input
              type="text"
              [formControl]="pinControl"
              placeholder="Optional handover PIN"
              class="w-full h-11 px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113]"
            />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                [disabled]="actionBusy()"
                (click)="confirmPickup()"
                class="min-h-[46px] rounded-[12px] bg-[#FEF6D8] border border-[#FDE68A] text-[#8A5E00] text-[13px] font-bold disabled:opacity-50"
              >
                Confirm pickup
              </button>
              <button
                type="button"
                [disabled]="actionBusy()"
                (click)="confirmDelivery()"
                class="min-h-[46px] rounded-[12px] bg-[#F5B800] text-black text-[13px] font-bold disabled:opacity-50"
              >
                Confirm delivery received
              </button>
            </div>
            @if (actionMsg()) {
              <p class="text-[12px] font-semibold" [class]="actionError() ? 'text-[#D64545]' : 'text-[#16834A]'">
                {{ actionMsg() }}
              </p>
            }
          </section>
        }

        <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-4 flex items-center justify-between gap-3">
          <div>
            <p class="text-[13px] font-bold text-[#111113]">Need full order details?</p>
            <p class="text-[12px] text-[#5E5E64]">View items, payment status, and booking history.</p>
          </div>
          <a
            [routerLink]="['/bookings', bookingId()]"
            class="min-h-[40px] px-4 rounded-[11px] bg-[#FAFAF7] border border-[#E6E6DF] text-[12px] font-bold text-[#111113] inline-flex items-center shrink-0"
          >
            View booking
          </a>
        </div>
      </main>
    </div>
  `,
})
export class RiderTrackingPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly api = inject(CustomerApiService);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));

  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly tracking = signal<GETCustomerTrackingBookingsBookingIdResponse | null>(null);

  readonly pinControl = new FormControl('');
  readonly actionBusy = signal(false);
  readonly actionMsg = signal<string | null>(null);
  readonly actionError = signal(false);

  readonly safeTrackingUrl = computed(() => sanitizeExternalHttpsUrl(this.tracking()?.trackingUrl));

  ngOnInit(): void {
    void this.loadTracking();
  }

  legLabel(leg: string): string {
    return leg === 'provider_to_customer' ? 'Return delivery' : 'Pickup to provider';
  }

  statusLabel(status: string): string {
    return String(status || 'pending').replaceAll('_', ' ');
  }

  async loadTracking(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id) return;
    if (!this.api.hasLiveSession()) {
      this.errorMsg.set('Please sign in to view live order tracking.');
      return;
    }
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      const data = await this.api.trackBooking(id);
      this.tracking.set(data);
    } catch (err: unknown) {
      this.errorMsg.set(
        formatApiErrorMessage(err, 'No active rider dispatch was found for this booking yet.'),
      );
    } finally {
      this.loading.set(false);
    }
  }

  async confirmPickup(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionMsg.set(null);
    this.actionError.set(false);
    try {
      const pin = this.pinControl.value?.trim() || undefined;
      await this.api.confirmLogisticsPickup(id, {pin});
      this.actionMsg.set('Pickup confirmed with server.');
      await this.loadTracking();
    } catch (err: unknown) {
      this.actionError.set(true);
      this.actionMsg.set(formatApiErrorMessage(err, 'Could not confirm pickup.'));
    } finally {
      this.actionBusy.set(false);
    }
  }

  async confirmDelivery(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionMsg.set(null);
    this.actionError.set(false);
    try {
      const pin = this.pinControl.value?.trim() || undefined;
      await this.api.confirmLogisticsDelivery(id, {pin});
      this.actionMsg.set('Delivery confirmed. Provider payout hold started.');
      void this.store.refreshBookingFromBackend(id);
      await this.loadTracking();
    } catch (err: unknown) {
      this.actionError.set(true);
      this.actionMsg.set(formatApiErrorMessage(err, 'Could not confirm delivery.'));
    } finally {
      this.actionBusy.set(false);
    }
  }
}
