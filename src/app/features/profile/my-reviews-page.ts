import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-my-reviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-14">
      <app-vokko-header title="My reviews" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-3.5">
        @for (rev of store.myReviews(); track rev.id) {
          <article class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-[15px] font-semibold text-[#17211D]">{{ rev.serviceName }}</p>
              <span class="inline-flex items-center gap-1 text-[14px] font-bold text-[#17211D] tabular-nums">
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C78316]">star</mat-icon>
                {{ rev.rating.toFixed(1) }}
              </span>
            </div>
            <p class="text-[12px] text-[#75827C]">{{ rev.dateLabel }}</p>
            <p class="text-[14px] text-[#17211D] leading-relaxed">{{ rev.comment }}</p>
          </article>
        } @empty {
          <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-8 text-center space-y-2">
            <mat-icon class="!text-[44px] !w-11 !h-11 text-[#A0AAA5]">rate_review</mat-icon>
            <h2 class="text-[17px] font-semibold text-[#17211D]">No reviews submitted yet</h2>
            <p class="text-[14px] text-[#75827C]">
              Completed bookings can be rated directly from your Bookings tab.
            </p>
          </div>
        }
      </main>
    </div>
  `,
})
export class MyReviewsPage {
  readonly store = inject(VokkoStore);
}
