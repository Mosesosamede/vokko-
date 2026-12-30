import {ChangeDetectionStrategy, Component, computed, inject, OnInit, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {TransactionRecord} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

type HistoryFilter = 'all' | 'payment' | 'wallet';

@Component({
  selector: 'app-transaction-history-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Transaction history" backRoute="/wallet" />

      <main class="max-w-2xl mx-auto px-5 py-6 space-y-4">
        <!-- Filter Tabs -->
        <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
          @for (tab of tabs; track tab.key) {
            <button
              type="button"
              (click)="activeFilter.set(tab.key)"
              class="h-9 px-4 rounded-full text-[13px] font-semibold border whitespace-nowrap transition-colors"
              [class]="
                activeFilter() === tab.key
                  ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                  : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
              "
            >
              {{ tab.label }}
            </button>
          }
        </div>

        @if (store.paymentsStatus() === 'error') {
          <div class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2">
            <span>{{ store.paymentsError() || 'Could not load transaction history right now.' }}</span>
            <button
              type="button"
              (click)="store.syncPaymentsFromBackend()"
              class="px-3 py-1.5 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        @if (store.paymentsStatus() === 'loading' && visibleRecords().length === 0) {
          <div class="space-y-3">
            <div class="h-24 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
            <div class="h-24 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
          </div>
        } @else if (visibleRecords().length > 0) {
          <div class="space-y-3">
            @for (txn of visibleRecords(); track txn.id) {
              <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-2.5 transition-colors">
                <button
                  type="button"
                  (click)="toggleDetails(txn.id)"
                  [attr.aria-expanded]="expandedId() === txn.id"
                  class="w-full text-left space-y-2"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-[15px] font-semibold text-[#111113] truncate">{{ txn.description }}</p>
                      <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                        {{ txn.bookingReference }} · {{ txn.reference }}
                      </p>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-[16px] font-bold text-[#111113] tabular-nums">
                        {{ store.formatNgn(txn.amount) }}
                      </p>
                      <span
                        class="text-[12px] font-semibold capitalize"
                        [class]="statusColorClass(txn.status)"
                      >
                        {{ txn.status }}
                      </span>
                    </div>
                  </div>

                  <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-between text-[12px] text-[#5E5E64]">
                    <span>{{ txn.methodLabel }}@if (txn.dateLabel) { · {{ txn.dateLabel }} }</span>
                    <span class="inline-flex items-center gap-0.5 font-semibold text-[#8A5E00]">
                      <span>{{ expandedId() === txn.id ? 'Hide details' : 'Details' }}</span>
                      <mat-icon class="!text-[16px] !w-4 !h-4">
                        {{ expandedId() === txn.id ? 'expand_less' : 'expand_more' }}
                      </mat-icon>
                    </span>
                  </div>
                </button>

                @if (expandedId() === txn.id) {
                  <div class="pt-2.5 border-t border-[#E6E6DF] bg-[#FAFAF7] rounded-[12px] p-3 space-y-1.5 text-[12px]">
                    <div class="flex justify-between gap-2">
                      <span class="text-[#5E5E64]">Payment reference</span>
                      <span class="font-semibold text-[#111113] tabular-nums">{{ txn.reference }}</span>
                    </div>
                    @if (txn.bookingReference) {
                      <div class="flex justify-between gap-2">
                        <span class="text-[#5E5E64]">Booking reference</span>
                        <span class="font-semibold text-[#111113] tabular-nums">{{ txn.bookingReference }}</span>
                      </div>
                    }
                    <div class="flex justify-between gap-2">
                      <span class="text-[#5E5E64]">Amount</span>
                      <span class="font-semibold text-[#111113] tabular-nums">
                        {{ store.formatNgn(txn.amount) }} ({{ txn.currency || 'NGN' }})
                      </span>
                    </div>
                    @if (txn.settlementState) {
                      <div class="flex justify-between gap-2">
                        <span class="text-[#5E5E64]">Settlement status</span>
                        <span class="font-semibold text-[#111113] capitalize">
                          {{ txn.settlementState.replaceAll('_', ' ') }}
                        </span>
                      </div>
                    }
                    @if (txn.rawStatus) {
                      <div class="flex justify-between gap-2">
                        <span class="text-[#5E5E64]">Gateway state</span>
                        <span class="font-semibold text-[#111113]">{{ txn.rawStatus }}</span>
                      </div>
                    }
                    @if (txn.failureReason) {
                      <div class="flex justify-between gap-2">
                        <span class="text-[#5E5E64]">Note</span>
                        <span class="font-semibold text-[#D64545] text-right">{{ txn.failureReason }}</span>
                      </div>
                    }

                    <div class="pt-2 flex items-center justify-end gap-2">
                      @if (txn.status === 'pending' && txn.bookingId) {
                        <a
                          [routerLink]="['/checkout', txn.bookingId, 'result']"
                          [queryParams]="{ref: txn.reference}"
                          class="px-3 py-1.5 rounded-[8px] bg-[#F5B800] text-black text-[12px] font-bold"
                        >
                          Verify status
                        </a>
                      }
                      @if (txn.bookingId) {
                        <a
                          [routerLink]="['/bookings', txn.bookingId]"
                          class="px-3 py-1.5 rounded-[8px] bg-white border border-[#E6E6DF] text-[#111113] text-[12px] font-semibold"
                        >
                          View booking
                        </a>
                      }
                    </div>
                  </div>
                }
              </article>
            }
          </div>
        } @else {
          <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-10 text-center space-y-2.5">
            <mat-icon class="!text-[40px] !w-10 !h-10 text-[#919198]">receipt_long</mat-icon>
            <h2 class="text-[16px] font-bold text-[#111113]">No transactions yet</h2>
            <p class="text-[13px] text-[#5E5E64]">
              Your Kora Pay checkouts and wallet transactions will appear here once recorded by the backend.
            </p>
          </div>
        }
      </main>
    </div>
  `,
})
export class TransactionHistoryPage implements OnInit {
  readonly store = inject(VokkoStore);
  readonly activeFilter = signal<HistoryFilter>('all');
  readonly expandedId = signal<string | null>(null);

  readonly tabs: {key: HistoryFilter; label: string}[] = [
    {key: 'all', label: 'All'},
    {key: 'payment', label: 'Kora Pay'},
    {key: 'wallet', label: 'Wallet ledger'},
  ];

  readonly visibleRecords = computed<TransactionRecord[]>(() => {
    const filter = this.activeFilter();
    const payments = this.store.paymentRecords();
    const wallet = this.store.transactions();
    const combined =
      filter === 'payment'
        ? payments
        : filter === 'wallet'
          ? wallet
          : [...payments, ...wallet];

    const seen = new Set<string>();
    return combined
      .filter((item) => {
        const key = `${item.source ?? 'tx'}:${item.reference}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => (b.createdAt ?? b.dateLabel).localeCompare(a.createdAt ?? a.dateLabel));
  });

  ngOnInit(): void {
    void this.store.syncPaymentsFromBackend();
  }

  toggleDetails(id: string): void {
    this.expandedId.update((curr) => (curr === id ? null : id));
  }

  statusColorClass(status: TransactionRecord['status']): string {
    if (status === 'successful' || status === 'captured') return 'text-[#16834A]';
    if (status === 'pending' || status === 'reserved') return 'text-[#C78316]';
    if (status === 'released' || status === 'refunded') return 'text-[#2877C7]';
    return 'text-[#D64545]';
  }
}
