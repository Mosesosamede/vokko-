import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

@Component({
  selector: 'app-wallet-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-[92px] lg:pb-12">
      <app-desktop-topbar />

      <header class="bg-white border-b border-[#E8EEEB]">
        <div class="max-w-4xl mx-auto px-5 lg:px-8 py-4">
          <h1 class="text-[24px] font-bold text-[#17211D]">Payments</h1>
          <p class="text-[13px] text-[#75827C] mt-0.5">
            Direct checkout methods and verified booking payment records
          </p>
        </div>
      </header>

      <main class="max-w-4xl mx-auto px-5 lg:px-8 py-6 space-y-6">
        <!-- Real Booking Payment Summary (no invented wallet balance) -->
        <section class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div class="bg-white border border-[#E8EEEB] rounded-[18px] p-5 shadow-[0_3px_12px_rgba(23,33,29,0.03)] flex items-start justify-between gap-3">
            <div>
              <p class="text-[12px] font-semibold text-[#75827C]">Completed payments</p>
              <p class="text-[26px] font-extrabold text-[#17211D] tabular-nums mt-1">
                {{ store.formatNgn(totalPaid()) }}
              </p>
              <p class="text-[12px] text-[#75827C] mt-1">
                Across {{ successfulTxnCount() }} verified payments
              </p>
            </div>
            <div class="w-10 h-10 rounded-[12px] bg-[#E9F7EF] text-[#16834A] flex items-center justify-center shrink-0">
              <mat-icon class="!text-[20px] !w-5 !h-5">verified</mat-icon>
            </div>
          </div>

          <div class="bg-gradient-to-br from-white to-[#E6F4EF]/55 border border-[#DCE8E2] rounded-[18px] p-5 shadow-[0_3px_12px_rgba(23,33,29,0.03)] flex items-start justify-between gap-3">
            <div>
              <p class="text-[12px] font-semibold text-[#75827C]">Pending booking checkout</p>
              <p class="text-[26px] font-extrabold text-[#087F5B] tabular-nums mt-1">
                {{ store.formatNgn(pendingPayable()) }}
              </p>
              @if (nextUnpaidBooking(); as bk) {
                <a
                  [routerLink]="['/checkout', bk.id]"
                  class="inline-flex items-center gap-1 text-[13px] font-semibold text-[#087F5B] hover:underline mt-1"
                >
                  <span>Pay {{ bk.reference }}</span>
                  <mat-icon class="!text-[16px] !w-4 !h-4">arrow_forward</mat-icon>
                </a>
              } @else {
                <p class="text-[12px] text-[#75827C] mt-1">All confirmed bookings are settled</p>
              }
            </div>
            <div class="w-10 h-10 rounded-[12px] bg-[#E6F4EF] text-[#087F5B] flex items-center justify-center shrink-0">
              <mat-icon class="!text-[20px] !w-5 !h-5">payments</mat-icon>
            </div>
          </div>
        </section>

        <!-- Saved Payment Methods -->
        <section class="bg-white border border-[#E8EEEB] rounded-[18px] p-5 shadow-[0_3px_12px_rgba(23,33,29,0.03)] space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-[17px] font-semibold text-[#17211D]">Payment methods</h2>
            <a
              routerLink="/payments/methods"
              class="min-h-[40px] px-2 inline-flex items-center text-[14px] font-semibold text-[#087F5B] hover:underline"
            >
              Manage
            </a>
          </div>

          <div class="divide-y divide-[#E8EEEB]">
            @for (pm of store.paymentMethods(); track pm.id) {
              <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-10 h-10 rounded-[12px] bg-[#E6F4EF] text-[#087F5B] flex items-center justify-center shrink-0">
                    <mat-icon class="!text-[20px] !w-5 !h-5">
                      {{ pm.type === 'card' ? 'credit_card' : 'account_balance' }}
                    </mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[14px] font-semibold text-[#17211D] truncate">
                      {{ pm.brand }} ·••• {{ pm.last4 }}
                    </p>
                    <p class="text-[12px] text-[#75827C]">{{ pm.expiryOrBank }}</p>
                  </div>
                </div>
                @if (pm.isDefault) {
                  <span class="text-[12px] font-semibold text-[#087F5B]">Default</span>
                }
              </div>
            }
          </div>
        </section>

        <!-- Recent Transactions -->
        <section class="bg-white border border-[#E8EEEB] rounded-[18px] p-5 shadow-[0_3px_12px_rgba(23,33,29,0.03)] space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-[17px] font-semibold text-[#17211D]">Recent transactions</h2>
            <a
              routerLink="/payments/history"
              class="min-h-[40px] px-2 inline-flex items-center text-[14px] font-semibold text-[#087F5B] hover:underline"
            >
              View all
            </a>
          </div>

          <div class="divide-y divide-[#E8EEEB]">
            @for (txn of store.transactions().slice(0, 4); track txn.id) {
              <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                    [class]="
                      txn.status === 'successful'
                        ? 'bg-[#E9F7EF] text-[#16834A]'
                        : txn.status === 'pending'
                          ? 'bg-[#FFF5DF] text-[#C78316]'
                          : 'bg-[#FDECEC] text-[#D64545]'
                    "
                  >
                    <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">receipt_long</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-[14px] font-semibold text-[#17211D] truncate">{{ txn.description }}</p>
                    <p class="text-[12px] text-[#75827C] tabular-nums mt-0.5">
                      {{ txn.bookingReference }} · {{ txn.dateLabel }}
                    </p>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <p class="text-[14px] font-bold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(txn.amount) }}
                  </p>
                  <p
                    class="text-[12px] font-semibold capitalize"
                    [class]="
                      txn.status === 'successful'
                        ? 'text-[#16834A]'
                        : txn.status === 'pending'
                          ? 'text-[#C78316]'
                          : 'text-[#D64545]'
                    "
                  >
                    {{ txn.status }}
                  </p>
                </div>
              </div>
            }
          </div>
        </section>
      </main>

      <app-bottom-nav />
    </div>
  `,
})
export class WalletPage {
  readonly store = inject(VokkoStore);

  readonly successfulTxns = computed(() =>
    this.store.transactions().filter((t) => t.status === 'successful'),
  );

  readonly successfulTxnCount = computed(() => this.successfulTxns().length);

  readonly totalPaid = computed(() =>
    this.successfulTxns().reduce((sum, t) => sum + t.amount, 0),
  );

  readonly unpaidBookings = computed(() =>
    this.store
      .bookings()
      .filter((b) => b.status !== 'cancelled' && (b.paymentStatus === 'pending' || b.paymentStatus === 'failed')),
  );

  readonly pendingPayable = computed(() =>
    this.unpaidBookings().reduce((sum, b) => sum + this.store.getBookingTotal(b), 0),
  );

  readonly nextUnpaidBooking = computed(() => this.unpaidBookings()[0] ?? null);
}
