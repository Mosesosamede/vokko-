import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {
  CustomerPaymentState,
  CustomerSettlementState,
} from '../../core/customer-api.models';
import {VokkoStore} from '../../core/vokko-store';

type ResultStatus =
  | 'verifying'
  | 'success'
  | 'pending'
  | 'failed'
  | 'cancelled'
  | 'refunded'
  | 'error';

@Component({
  selector: 'app-payment-result-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink],
  template: `
    <main class="min-h-screen bg-[#FAFAF7] px-5 py-10 flex items-center justify-center">
      <div class="w-full max-w-md bg-white border border-[#E6E6DF] rounded-[24px] p-6 space-y-6 shadow-[0_8px_24px_rgba(17,17,19,0.06)]">
        @switch (resultState()) {
          @case ('verifying') {
            <div class="flex flex-col items-center text-center space-y-3 py-4">
              <div class="w-16 h-16 rounded-full bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                <mat-icon class="!text-[32px] !w-8 !h-8 animate-spin">progress_activity</mat-icon>
              </div>
              <h1 class="text-[22px] font-bold text-[#111113]">Verifying payment...</h1>
              <p class="text-[14px] text-[#5E5E64]">
                Confirming your transaction status directly with the Vokko server.
              </p>
            </div>
          }

          @case ('success') {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#E8F8EE] text-[#16834A] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">check_circle</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#111113]">Payment confirmed</h1>
              <p class="text-[14px] text-[#5E5E64]">
                Verified by server. Settlement status: {{ settlementLabel() }}.
              </p>
            </div>
          }

          @case ('pending') {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">schedule</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#111113]">Payment pending</h1>
              <p class="text-[14px] text-[#5E5E64]">
                Kora Pay settlement is still processing or awaiting webhook confirmation. Tap verify again in a moment instead of starting a new payment.
              </p>
            </div>
          }

          @case ('cancelled') {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FFF5DF] text-[#8A5E00] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">cancel</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#111113]">Checkout cancelled</h1>
              <p class="text-[14px] text-[#5E5E64]">
                The payment was cancelled before completion. No charge was confirmed by the server.
              </p>
            </div>
          }

          @case ('refunded') {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">replay</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#111113]">Payment refunded</h1>
              <p class="text-[14px] text-[#5E5E64]">
                Status: {{ paymentState() || 'refunded' }}.
              </p>
            </div>
          }

          @case ('failed') {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FDECEC] text-[#D64545] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">error_outline</mat-icon>
              </div>
              <h1 class="text-[24px] font-bold text-[#111113]">Payment unsuccessful</h1>
              <p class="text-[14px] text-[#5E5E64]">
                The server confirmed this payment did not succeed. No funds were captured.
              </p>
            </div>
          }

          @default {
            <div class="flex flex-col items-center text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FDECEC] text-[#D64545] flex items-center justify-center">
                <mat-icon class="!text-[36px] !w-9 !h-9">wifi_off</mat-icon>
              </div>
              <h1 class="text-[22px] font-bold text-[#111113]">Could not verify payment</h1>
              <p class="text-[14px] text-[#5E5E64]">
                {{ errorMessage() || 'We could not confirm this payment with the server right now.' }}
              </p>
            </div>
          }
        }

        <div class="bg-[#FAFAF7] border border-[#E6E6DF] rounded-[16px] p-4 space-y-2 text-[13px]">
          <div class="flex justify-between gap-2">
            <span class="text-[#5E5E64]">Reference</span>
            <span class="font-semibold text-[#111113] tabular-nums truncate">{{ txnRef() || 'Unavailable' }}</span>
          </div>
          @if (booking(); as bk) {
            <div class="flex justify-between gap-2">
              <span class="text-[#5E5E64]">Booking</span>
              <span class="font-semibold text-[#111113] tabular-nums">{{ bk.reference }}</span>
            </div>
          }
          @if (paymentState()) {
            <div class="flex justify-between gap-2">
              <span class="text-[#5E5E64]">Payment state</span>
              <span class="font-semibold text-[#111113]">{{ paymentState() }}</span>
            </div>
          }
          @if (settlementState()) {
            <div class="flex justify-between gap-2">
              <span class="text-[#5E5E64]">Settlement</span>
              <span class="font-semibold text-[#111113]">{{ settlementLabel() }}</span>
            </div>
          }
        </div>

        <div class="space-y-2.5">
          @if (resultState() === 'pending' || resultState() === 'error') {
            <button
              type="button"
              [disabled]="verifyingInFlight()"
              (click)="verify()"
              class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-60 text-black text-[15px] font-semibold"
            >
              Verify again
            </button>
          }

          @if (resultState() === 'failed' || resultState() === 'cancelled') {
            <a
              [routerLink]="['/checkout', bookingId()]"
              class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center"
            >
              Try payment again
            </a>
          }

          <a
            [routerLink]="bookingId() ? ['/bookings', bookingId()] : ['/bookings']"
            class="w-full h-[48px] rounded-[14px] bg-[#111113] text-white text-[14px] font-semibold flex items-center justify-center"
          >
            View booking
          </a>
        </div>
      </div>
    </main>
  `,
})
export class PaymentResultPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly txnRef = signal(this.resolveInitialRef());
  readonly verifyingInFlight = signal(false);

  readonly resultState = signal<ResultStatus>('verifying');
  readonly paymentState = signal<CustomerPaymentState | null>(null);
  readonly settlementState = signal<CustomerSettlementState | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly settlementLabel = computed(() => {
    const s = this.settlementState();
    if (s === 'funds_available') return 'Funds available';
    if (s === 'funds_settled') return 'Funds settled';
    if (s === 'unsettled') return 'Awaiting settlement';
    return 'Pending';
  });

  private resolveInitialRef(): string {
    const qp = this.route.snapshot.queryParamMap;
    const fromUrl =
      qp.get('reference') ??
      qp.get('ref') ??
      qp.get('trxref') ??
      qp.get('payment_reference') ??
      '';
    if (fromUrl.trim()) return fromUrl.trim();
    const bId = this.route.snapshot.paramMap.get('bookingId') ?? '';
    return this.store.getPendingPaymentForBooking(bId)?.reference ?? '';
  }

  ngOnInit(): void {
    void this.verify();
  }

  async verify(): Promise<void> {
    if (this.verifyingInFlight()) return;
    const ref = this.txnRef().trim();
    const cancelledParam = this.route.snapshot.queryParamMap.get('cancelled');

    if (!ref) {
      if (cancelledParam === '1' || cancelledParam === 'true') {
        this.resultState.set('cancelled');
        return;
      }
      this.resultState.set('error');
      this.errorMessage.set(
        'No payment reference was found. Open your booking or transaction history to check payment status.',
      );
      return;
    }

    this.verifyingInFlight.set(true);
    this.resultState.set('verifying');
    this.errorMessage.set(null);
    try {
      const res = await this.store.verifyPaymentReference(ref, this.bookingId());
      if (!res.ok || !res.data) {
        this.resultState.set('error');
        this.errorMessage.set(res.error ?? 'Verification failed.');
        return;
      }

      const d = res.data;
      const pState = (d.paymentState ?? d.payment?.payment_state ?? null) as CustomerPaymentState | null;
      const sState = (d.settlementState ?? d.payment?.settlement_state ?? null) as CustomerSettlementState | null;
      const rawStatus = String(d.status ?? d.payment?.status ?? '').toLowerCase();
      this.paymentState.set(pState);
      this.settlementState.set(sState);

      if (pState === 'payment_successful' || d.alreadyVerified === true || d.verified === true) {
        this.resultState.set('success');
        void this.store.syncWalletFromBackend();
        return;
      }
      if (pState === 'refunded' || pState === 'partially_refunded') {
        this.resultState.set('refunded');
        return;
      }
      if (rawStatus === 'cancelled' || rawStatus === 'canceled') {
        this.resultState.set('cancelled');
        return;
      }
      if (pState === 'payment_failed' || rawStatus === 'failed') {
        this.resultState.set('failed');
        return;
      }
      if (cancelledParam === '1' || cancelledParam === 'true') {
        this.resultState.set('cancelled');
        return;
      }
      this.resultState.set('pending');
    } finally {
      this.verifyingInFlight.set(false);
    }
  }
}
