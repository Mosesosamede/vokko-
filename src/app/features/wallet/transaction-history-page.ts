import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-transaction-history-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Transaction history" backRoute="/wallet" />

      <main class="max-w-2xl mx-auto px-5 py-6 space-y-3">
        @for (txn of store.transactions(); track txn.id) {
          <a
            [routerLink]="['/bookings', txn.bookingId]"
            class="block bg-white border border-[#E6E6DF] hover:border-[#FDE68A] rounded-[16px] p-4 space-y-2 transition-colors"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[15px] font-semibold text-[#111113] truncate">{{ txn.description }}</p>
                <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                  {{ txn.bookingReference }} · {{ txn.reference }}
                </p>
              </div>
              <p class="text-[16px] font-bold text-[#111113] tabular-nums shrink-0">
                {{ store.formatNgn(txn.amount) }}
              </p>
            </div>

            <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-between text-[12px]">
              <span class="text-[#5E5E64]">{{ txn.methodLabel }} · {{ txn.dateLabel }}</span>
              <span
                class="font-semibold capitalize"
                [class]="
                  txn.status === 'successful'
                    ? 'text-[#16834A]'
                    : txn.status === 'pending'
                      ? 'text-[#C78316]'
                      : 'text-[#D64545]'
                "
              >
                {{ txn.status }}
              </span>
            </div>
          </a>
        }
      </main>
    </div>
  `,
})
export class TransactionHistoryPage {
  readonly store = inject(VokkoStore);
}
