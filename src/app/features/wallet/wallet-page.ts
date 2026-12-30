import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

type WalletVerifyState = 'idle' | 'verifying' | 'success' | 'pending' | 'failed' | 'cancelled' | 'error';

@Component({
  selector: 'app-wallet-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[92px] lg:pb-12">
      <app-desktop-topbar />

      <header class="bg-white border-b border-[#E6E6DF]">
        <div class="max-w-4xl mx-auto px-5 lg:px-8 py-4 flex items-center justify-between gap-3">
          <div>
            <h1 class="text-[24px] font-bold text-[#111113]">blimi Wallet</h1>
            <p class="text-[13px] text-[#5E5E64] mt-0.5">
              Balances and transactions are synced directly from the Vokko backend
            </p>
          </div>
          @if (store.walletStatus() !== 'disabled') {
            <button
              type="button"
              (click)="showAddFunds.set(true)"
              class="min-h-[44px] px-4 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add</mat-icon>
              <span>Add funds</span>
            </button>
          }
        </div>
      </header>

      <main class="max-w-4xl mx-auto px-5 lg:px-8 py-6 space-y-6">
        <!-- Callback Funding Verification Status Banner -->
        @if (verifyState() !== 'idle') {
          <section
            class="rounded-[16px] p-4 border flex items-start justify-between gap-3"
            [class]="
              verifyState() === 'success'
                ? 'bg-[#E8F8EE] border-[#B6E6C6] text-[#16834A]'
                : verifyState() === 'failed' || verifyState() === 'error'
                  ? 'bg-[#FDECEC] border-[#F5B7B7] text-[#D64545]'
                  : 'bg-[#FFF5DF] border-[#EED9A5] text-[#6E4900]'
            "
          >
            <div class="space-y-0.5">
              <p class="text-[13px] font-bold">{{ verifyTitle() }}</p>
              <p class="text-[12px]">{{ verifyMessage() }}</p>
            </div>
            @if (verifyState() === 'pending' || verifyState() === 'error') {
              <button
                type="button"
                (click)="verifyFundingCallback(pendingCallbackRef())"
                class="px-3 py-1.5 rounded-[9px] bg-white text-[#111113] text-[12px] font-bold shrink-0"
              >
                Verify again
              </button>
            }
          </section>
        }

        @if (store.walletStatus() === 'disabled') {
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-2.5">
            <mat-icon class="!text-[36px] !w-9 !h-9 text-[#8A5E00]">account_balance_wallet</mat-icon>
            <h2 class="text-[18px] font-bold text-[#111113]">Wallet is currently unavailable</h2>
            <p class="text-[13px] text-[#5E5E64]">
              {{ store.walletError() || 'Use Kora Pay at checkout for order payments. Your payment history remains available below.' }}
            </p>
            <a
              routerLink="/payments/history"
              class="inline-flex min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-bold items-center"
            >
              View payment history
            </a>
          </section>
        } @else {
          @if (store.walletStatus() === 'error') {
            <section class="p-4 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-3">
              <span class="font-semibold">{{ store.walletError() || 'Could not load wallet balance.' }}</span>
              <button
                type="button"
                (click)="store.syncWalletFromBackend()"
                class="px-3 py-1.5 rounded-[9px] bg-white text-[#D64545] text-[12px] font-bold shrink-0"
              >
                Retry
              </button>
            </section>
          }

          <!-- Wallet Balances -->
          <section class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div class="bg-gradient-to-br from-[#111113] to-[#1F1F24] text-white border border-[#F5B800]/35 rounded-[20px] p-5 shadow-[0_6px_20px_rgba(245,184,0,0.22)] flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-white/80">Available balance</p>
                <p class="text-[30px] font-extrabold text-[#FACC15] tabular-nums mt-1">
                  @if (store.walletStatus() === 'loading' && !store.walletAvailableBalance()) {
                    Loading...
                  } @else {
                    {{ store.formatNgn(store.walletAvailableBalance()) }}
                  }
                </p>
                <button
                  type="button"
                  (click)="showAddFunds.set(true)"
                  class="mt-3 min-h-[36px] px-3.5 rounded-[10px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[12px] font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">add_circle_outline</mat-icon>
                  <span>Top up wallet</span>
                </button>
              </div>
              <div class="w-11 h-11 rounded-[14px] bg-[#F5B800]/15 text-[#FACC15] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">account_balance_wallet</mat-icon>
              </div>
            </div>

            <div class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 shadow-[0_3px_12px_rgba(17,17,19,0.03)] flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#5E5E64]">Reserved for active orders</p>
                <p class="text-[28px] font-extrabold text-[#111113] tabular-nums mt-1">
                  {{ store.formatNgn(store.walletReservedBalance()) }}
                </p>
                <p class="text-[12px] text-[#5E5E64] mt-2">
                  {{ activeReservationCount() }} active {{ activeReservationCount() === 1 ? 'hold' : 'holds' }} · Settled by backend
                </p>
              </div>
              <div class="w-11 h-11 rounded-[14px] bg-[#FFF5DF] text-[#C78316] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">lock_clock</mat-icon>
              </div>
            </div>
          </section>
        }

        <!-- Wallet & Order Transaction Ledger -->
        <section class="bg-white border border-[#E6E6DF] rounded-[18px] p-5 shadow-[0_3px_12px_rgba(17,17,19,0.03)] space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-[17px] font-semibold text-[#111113]">Recent ledger &amp; payments</h2>
            <a
              routerLink="/payments/history"
              class="min-h-[40px] px-2 inline-flex items-center text-[14px] font-semibold text-[#8A5E00] hover:underline"
            >
              View all
            </a>
          </div>

          @if (recentEntries().length > 0) {
            <div class="divide-y divide-[#E6E6DF]">
              @for (txn of recentEntries(); track txn.id) {
                <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    <div
                      class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                      [class]="txnIconStyle(txn.status)"
                    >
                      <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">receipt_long</mat-icon>
                    </div>
                    <div class="min-w-0">
                      <p class="text-[14px] font-semibold text-[#111113] truncate">{{ txn.description }}</p>
                      <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                        {{ txn.reference }}@if (txn.dateLabel) { · {{ txn.dateLabel }} }
                      </p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <p class="text-[14px] font-bold text-[#111113] tabular-nums">
                      {{ store.formatNgn(txn.amount) }}
                    </p>
                    <p class="text-[12px] font-semibold capitalize" [class]="txnStatusText(txn.status)">
                      {{ txn.status }}
                    </p>
                  </div>
                </div>
              }
            </div>
          } @else {
            <p class="text-[13px] text-[#5E5E64]">
              No wallet or payment transactions recorded yet.
            </p>
          }
        </section>
      </main>

      <!-- Add Funds Sheet -->
      @if (showAddFunds()) {
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add funds to blimi Wallet"
          class="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
        >
          <button
            type="button"
            (click)="showAddFunds.set(false)"
            aria-label="Close top up sheet"
            class="fixed inset-0 bg-black/45 cursor-default"
          ></button>
          <div class="relative z-10 w-full max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] p-5 pb-7 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-[18px] font-bold text-[#111113]">Add funds to wallet</h2>
              <button
                type="button"
                (click)="showAddFunds.set(false)"
                aria-label="Close"
                class="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5E5E64]"
              >
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <div class="grid grid-cols-3 gap-2">
              @for (preset of [5000, 15000, 30000]; track preset) {
                <button
                  type="button"
                  (click)="topUpAmount.set(preset)"
                  class="min-h-[44px] rounded-[12px] border text-[13px] font-bold tabular-nums"
                  [class]="
                    topUpAmount() === preset
                      ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                      : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113]'
                  "
                >
                  +{{ store.formatNgn(preset) }}
                </button>
              }
            </div>

            <div>
              <label for="wallet-topup-input" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                Custom amount (NGN)
              </label>
              <input
                id="wallet-topup-input"
                type="number"
                [value]="topUpAmount()"
                (input)="onAmountInput($event)"
                class="w-full h-12 px-3.5 rounded-[13px] bg-[#FAFAF7] border border-[#DDDCD4] text-[16px] font-bold text-[#111113] tabular-nums"
              />
            </div>

            @if (topUpError()) {
              <p class="text-[12px] font-semibold text-[#D64545]">{{ topUpError() }}</p>
            }

            <button
              type="button"
              [disabled]="fundingBusy() || store.walletBusy()"
              (click)="confirmTopUp()"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold disabled:opacity-60"
            >
              {{ fundingBusy() || store.walletBusy() ? 'Initializing Kora Pay...' : 'Add ' + store.formatNgn(topUpAmount()) }}
            </button>
          </div>
        </div>
      }

      <app-bottom-nav />
    </div>
  `,
})
export class WalletPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly showAddFunds = signal(false);
  readonly topUpAmount = signal(15000);
  readonly topUpError = signal<string | null>(null);
  readonly fundingBusy = signal(false);

  readonly verifyState = signal<WalletVerifyState>('idle');
  readonly verifyMessage = signal('');
  readonly pendingCallbackRef = signal('');

  readonly verifyTitle = computed(() => {
    switch (this.verifyState()) {
      case 'verifying':
        return 'Verifying wallet funding...';
      case 'success':
        return 'Wallet funding confirmed';
      case 'pending':
        return 'Funding awaiting confirmation';
      case 'cancelled':
        return 'Funding cancelled';
      case 'failed':
        return 'Funding unsuccessful';
      case 'error':
        return 'Could not verify wallet top-up';
      default:
        return '';
    }
  });

  readonly activeReservationCount = computed(
    () => this.store.walletReservations().filter((r) => r.status === 'reserved').length,
  );

  readonly recentEntries = computed(() => {
    const combined = [...this.store.transactions(), ...this.store.paymentRecords()];
    const seen = new Set<string>();
    return combined
      .filter((item) => {
        if (seen.has(item.reference)) return false;
        seen.add(item.reference);
        return true;
      })
      .slice(0, 6);
  });

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const ref = (
      qp.get('reference') ??
      qp.get('ref') ??
      qp.get('trxref') ??
      qp.get('payment_reference') ??
      this.store.getPendingWalletTopupRef()
    ).trim();

    if (ref) {
      this.pendingCallbackRef.set(ref);
      void this.verifyFundingCallback(ref);
      return;
    }

    void this.store.syncPaymentsFromBackend();
  }

  async verifyFundingCallback(ref: string): Promise<void> {
    if (!ref.trim()) return;
    this.verifyState.set('verifying');
    this.verifyMessage.set(`Checking reference ${ref} with the server...`);
    const res = await this.store.verifyPaymentReference(ref);
    if (!res.ok || !res.data) {
      this.verifyState.set('error');
      this.verifyMessage.set(res.error ?? 'Could not verify your wallet funding reference.');
      return;
    }
    const d = res.data;
    const pState = d.paymentState ?? d.payment?.payment_state;
    const rawStatus = String(d.status ?? d.payment?.status ?? '').toLowerCase();

    if (pState === 'payment_successful' || d.alreadyVerified === true || d.verified === true) {
      this.verifyState.set('success');
      this.verifyMessage.set(`Payment ${ref} verified. Syncing your latest wallet balance...`);
      await this.store.syncPaymentsFromBackend();
      return;
    }
    if (rawStatus === 'cancelled' || rawStatus === 'canceled') {
      this.verifyState.set('cancelled');
      this.verifyMessage.set(`Funding attempt ${ref} was cancelled. Wallet balance was not changed.`);
      return;
    }
    if (pState === 'payment_failed' || rawStatus === 'failed') {
      this.verifyState.set('failed');
      this.verifyMessage.set(`Payment ${ref} failed on Kora Pay.`);
      return;
    }
    this.verifyState.set('pending');
    this.verifyMessage.set(
      `Payment ${ref} is still pending settlement. Tap Verify again shortly without paying twice.`,
    );
    void this.store.syncPaymentsFromBackend();
  }

  onAmountInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val)) {
      this.topUpAmount.set(val);
    }
  }

  async confirmTopUp(): Promise<void> {
    if (this.fundingBusy()) return;
    this.topUpError.set(null);
    this.fundingBusy.set(true);
    try {
      const res = await this.store.topUpWallet(this.topUpAmount());
      if (!res.ok) {
        this.topUpError.set(res.error ?? 'Could not initialize wallet funding payment.');
        return;
      }
      if (res.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
        return;
      }
      if (res.reference) {
        this.pendingCallbackRef.set(res.reference);
        this.showAddFunds.set(false);
        this.verifyState.set('pending');
        this.verifyMessage.set(
          `Funding initialized (Ref: ${res.reference}). Complete checkout, then tap Verify again.`,
        );
        return;
      }
      this.topUpError.set('Funding initialized, awaiting payment confirmation from server.');
    } finally {
      this.fundingBusy.set(false);
    }
  }

  txnIconStyle(status: string): string {
    if (status === 'successful' || status === 'captured') return 'bg-[#FEF9E2] text-[#16834A]';
    if (status === 'reserved' || status === 'pending') return 'bg-[#FFF5DF] text-[#C78316]';
    if (status === 'released' || status === 'refunded') return 'bg-[#EAF3FD] text-[#2877C7]';
    return 'bg-[#FDECEC] text-[#D64545]';
  }

  txnStatusText(status: string): string {
    if (status === 'successful' || status === 'captured') return 'text-[#16834A]';
    if (status === 'reserved' || status === 'pending') return 'text-[#C78316]';
    if (status === 'released' || status === 'refunded') return 'text-[#2877C7]';
    return 'text-[#D64545]';
  }
}
