import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-transaction-history-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-14">
      <app-vokko-header title="Transaction history" backRoute="/wallet" />

      <main class="max-w-2xl mx-auto px-5 py-6 space-y-3">
        @for (txn of store.transactions(); track txn.id) {
          <a
            [routerLink]="['/bookings', txn.bookingId]"
            class="block bg-white border border-[#E8EEEB] hover:border-[#B7E4D4] rounded-[16px] p-4 space-y-2 transition-colors"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[15px] font-semibold text-[#17211D] truncate">{{ txn.description }}</p>
                <p class="text-[12px] text-[#75827C] tabular-nums mt-0.5">
                  {{ txn.bookingReference }} · {{ txn.reference }}
                </p>
              </div>
              <p class="text-[16px] font-bold text-[#17211D] tabular-nums shrink-0">
                {{ store.formatNgn(txn.amount) }}
              </p>
            </div>

            <div class="pt-2 border-t border-[#E8EEEB] flex items-center justify-between text-[12px]">
              <span class="text-[#75827C]">{{ txn.methodLabel }} · {{ txn.dateLabel }}</span>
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
