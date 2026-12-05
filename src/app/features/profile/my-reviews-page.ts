import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {formatApiErrorMessage} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-my-reviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="My reviews" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-3.5">
        @for (rev of store.myReviews(); track rev.id) {
          <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-[15px] font-semibold text-[#111113]">{{ rev.serviceName }}</p>
              <span class="inline-flex items-center gap-1 text-[14px] font-bold text-[#111113] tabular-nums">
                <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C78316]">star</mat-icon>
                {{ rev.rating.toFixed(1) }}
              </span>
            </div>
            <p class="text-[12px] text-[#5E5E64]">{{ rev.dateLabel }}</p>
            <p class="text-[14px] text-[#111113] leading-relaxed">{{ rev.comment }}</p>

            @if (rev.backendReviewId && store.customerApi.hasLiveSession()) {
              <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-between gap-2">
                @if (reportedIds().includes(rev.id)) {
                  <span class="text-[12px] font-medium text-[#16834A] inline-flex items-center gap-1">
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">flag</mat-icon>
                    <span>Reported for review</span>
                  </span>
                } @else {
                  <button
                    type="button"
                    (click)="toggleReport(rev.id)"
                    class="text-[12px] font-semibold text-[#5E5E64] hover:text-[#D64545] inline-flex items-center gap-1"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">flag</mat-icon>
                    <span>{{ reportingReviewId() === rev.id ? 'Cancel report' : 'Report' }}</span>
                  </button>
                }
              </div>

              @if (reportingReviewId() === rev.id) {
                <div class="pt-2 space-y-2">
                  <input
                    type="text"
                    [formControl]="reasonControl"
                    placeholder="Reason for reporting this review"
                    class="w-full h-[42px] px-3 rounded-[10px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                  />
                  @if (reportError()) {
                    <p class="text-[12px] text-[#D64545]">{{ reportError() }}</p>
                  }
                  <button
                    type="button"
                    [disabled]="submittingReport()"
                    (click)="submitReport(rev.id, rev.backendReviewId!)"
                    class="h-[38px] px-4 rounded-[10px] bg-[#D64545] text-white text-[12px] font-semibold disabled:opacity-60"
                  >
                    {{ submittingReport() ? 'Submitting...' : 'Submit report' }}
                  </button>
                </div>
              }
            }
          </article>
        } @empty {
          <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-8 text-center space-y-2">
            <mat-icon class="!text-[44px] !w-11 !h-11 text-[#919198]">rate_review</mat-icon>
            <h2 class="text-[17px] font-semibold text-[#111113]">No reviews submitted yet</h2>
            <p class="text-[14px] text-[#5E5E64]">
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

  readonly reportingReviewId = signal<string | null>(null);
  readonly submittingReport = signal(false);
  readonly reportError = signal<string | null>(null);
  readonly reportedIds = signal<string[]>([]);
  readonly reasonControl = new FormControl('', [Validators.required, Validators.minLength(3)]);

  toggleReport(localId: string): void {
    this.reportError.set(null);
    if (this.reportingReviewId() === localId) {
      this.reportingReviewId.set(null);
      this.reasonControl.reset('');
      return;
    }
    this.reportingReviewId.set(localId);
    this.reasonControl.reset('');
  }

  async submitReport(localId: string, backendReviewId: string): Promise<void> {
    this.reportError.set(null);
    if (this.reasonControl.invalid) {
      this.reasonControl.markAsTouched();
      this.reportError.set('Please enter a brief reason.');
      return;
    }
    const reason = (this.reasonControl.value ?? '').trim();
    this.submittingReport.set(true);
    try {
      await this.store.customerApi.reportReview(backendReviewId, {reason});
      this.reportedIds.update((list) => [...list, localId]);
      this.reportingReviewId.set(null);
      this.reasonControl.reset('');
    } catch (err: unknown) {
      this.reportError.set(formatApiErrorMessage(err, 'Unable to submit report.'));
    } finally {
      this.submittingReport.set(false);
    }
  }
}
