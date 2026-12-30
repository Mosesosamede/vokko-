import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-review-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <app-vokko-header
        title="Rate your experience"
        [subtitle]="booking()?.reference ?? ''"
        [backRoute]="'/bookings/' + bookingId()"
      />

      @if (booking(); as bk) {
        <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
          @if (provider(); as prov) {
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 flex items-center gap-3.5">
              <div
                class="w-12 h-12 rounded-[14px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[15px] text-[#8A5E00] shrink-0"
                [style.background-color]="prov.brandTint"
              >
                {{ prov.initials }}
              </div>
              <div class="min-w-0">
                <p class="text-[16px] font-semibold text-[#111113] truncate">{{ prov.name }}</p>
                <p class="text-[13px] text-[#5E5E64] truncate">{{ bk.serviceName }}</p>
              </div>
            </div>
          }

          @if (loadingInitial()) {
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-6 text-center space-y-2">
              <mat-icon class="!text-[26px] !w-[26px] !h-[26px] text-[#8A5E00] animate-spin">
                progress_activity
              </mat-icon>
              <p class="text-[13px] text-[#5E5E64]">Checking review status...</p>
            </div>
          } @else if (existingReview(); as rev) {
            <!-- Existing Submitted Review Display -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2 text-[#16834A]">
                  <mat-icon class="!text-[20px] !w-5 !h-5">verified</mat-icon>
                  <h2 class="text-[16px] font-bold text-[#111113]">
                    {{ justSubmitted() ? 'Thank you for your review' : 'Your review has been submitted' }}
                  </h2>
                </div>
                <span class="inline-flex items-center gap-1 text-[14px] font-bold text-[#8A5E00] tabular-nums">
                  <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#F5B800]">star</mat-icon>
                  {{ rev.rating.toFixed(1) }}
                </span>
              </div>

              <div class="flex items-center gap-1" aria-label="Submitted rating">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <mat-icon
                    class="!text-[22px] !w-[22px] !h-[22px]"
                    [class]="star <= rev.rating ? 'text-[#F5B800]' : 'text-[#E4DFC8]'"
                  >
                    {{ star <= rev.rating ? 'star' : 'star_border' }}
                  </mat-icon>
                }
              </div>

              <p class="text-[14px] text-[#111113] leading-relaxed bg-[#FAFAF7] border border-[#E6E6DF] rounded-[12px] p-3.5">
                {{ rev.comment }}
              </p>

              @if (rev.dateLabel) {
                <p class="text-[12px] text-[#5E5E64]">Submitted on {{ rev.dateLabel }}</p>
              }

              <div class="flex flex-wrap gap-2.5 pt-1">
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="flex-1 min-h-[46px] px-4 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold flex items-center justify-center"
                >
                  Back to booking
                </a>
                <a
                  routerLink="/profile/reviews"
                  class="flex-1 min-h-[46px] px-4 rounded-[12px] bg-white border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold flex items-center justify-center"
                >
                  My reviews
                </a>
              </div>
            </section>
          } @else if (bk.reviewed) {
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3 text-center">
              <mat-icon class="!text-[34px] !w-[34px] !h-[34px] text-[#16834A]">check_circle</mat-icon>
              <h2 class="text-[16px] font-bold text-[#111113]">Already reviewed</h2>
              <p class="text-[13px] text-[#5E5E64]">
                A review has already been recorded for booking {{ bk.reference }}.
              </p>
              <div class="flex gap-2.5 justify-center pt-1">
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="min-h-[44px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[13px] font-semibold inline-flex items-center"
                >
                  Back to booking
                </a>
                <a
                  routerLink="/profile/reviews"
                  class="min-h-[44px] px-5 rounded-[12px] bg-white border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold inline-flex items-center"
                >
                  My reviews
                </a>
              </div>
            </section>
          } @else if (!isEligibleForReview()) {
            <!-- Ineligible Booking Guard -->
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3 text-center">
              <mat-icon class="!text-[34px] !w-[34px] !h-[34px] text-[#C78316]">info</mat-icon>
              <h2 class="text-[16px] font-bold text-[#111113]">Booking not yet completed</h2>
              <p class="text-[13px] text-[#5E5E64]">
                Reviews are unlocked only after delivery is confirmed and the booking is marked completed.
              </p>
              <div class="flex flex-wrap gap-2.5 justify-center pt-1">
                @if (bk.status !== 'cancelled') {
                  <a
                    [routerLink]="['/bookings', bk.id, 'complete']"
                    class="min-h-[44px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[13px] font-semibold inline-flex items-center"
                  >
                    Go to completion
                  </a>
                }
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="min-h-[44px] px-5 rounded-[12px] bg-white border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold inline-flex items-center"
                >
                  Back to booking
                </a>
              </div>
            </section>
          } @else {
            <!-- Review Submission Form -->
            <form
              [formGroup]="reviewForm"
              (ngSubmit)="submit()"
              class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-5"
            >
              <div>
                <p class="text-[14px] font-semibold text-[#111113] mb-3">
                  How was the service quality?
                </p>
                <div class="flex items-center gap-2">
                  @for (star of [1, 2, 3, 4, 5]; track star) {
                    <button
                      type="button"
                      (click)="setRating(star)"
                      [attr.aria-label]="'Rate ' + star + ' stars'"
                      class="w-11 h-11 rounded-[12px] flex items-center justify-center transition-colors"
                      [class]="
                        star <= rating()
                          ? 'bg-[#FEF6D8] text-[#F5B800]'
                          : 'bg-[#FAFAF7] text-[#919198]'
                      "
                    >
                      <mat-icon class="!text-[26px] !w-[26px] !h-[26px]">
                        {{ star <= rating() ? 'star' : 'star_border' }}
                      </mat-icon>
                    </button>
                  }
                  <span class="ml-2 text-[14px] font-bold text-[#8A5E00] tabular-nums">
                    {{ rating() }}.0 / 5
                  </span>
                </div>
              </div>

              <div>
                <label for="review-comment" class="block text-[14px] font-semibold text-[#111113] mb-2">
                  Write a review
                </label>
                <textarea
                  id="review-comment"
                  formControlName="comment"
                  rows="4"
                  placeholder="Share punctuality, care with items, and overall quality..."
                  class="w-full p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113] placeholder:text-[#919198] focus:outline-none focus:border-[#F5B800] resize-none"
                ></textarea>
                @if (
                  reviewForm.controls.comment.touched &&
                  reviewForm.controls.comment.hasError('minlength')
                ) {
                  <p class="mt-1 text-[12px] text-[#D64545]">
                    Please enter at least 5 characters for your review.
                  </p>
                }
              </div>

              @if (submitError()) {
                <p role="alert" class="text-[13px] font-medium text-[#D64545] bg-[#FDECEC] rounded-[12px] p-3">
                  {{ submitError() }}
                </p>
              }

              <button
                type="submit"
                [disabled]="reviewForm.invalid || submitting()"
                class="w-full h-[54px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] disabled:bg-[#E4DFC8] disabled:text-[#5E5E64] text-black text-[16px] font-semibold transition-colors"
              >
                {{ submitting() ? 'Submitting review...' : 'Submit review' }}
              </button>
            </form>
          }
        </main>
      } @else {
        <main class="max-w-xl mx-auto px-5 py-10 text-center space-y-3">
          <p class="text-[15px] font-semibold text-[#111113]">Booking not found</p>
          <a
            routerLink="/bookings"
            class="inline-flex h-[44px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold items-center"
          >
            Back to bookings
          </a>
        </main>
      }
    </div>
  `,
})
export class ReviewPage implements OnInit, OnDestroy {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private routeSub: Subscription | null = null;

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly loadingInitial = signal(false);
  readonly rating = signal(5);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly justSubmitted = signal(false);

  readonly existingReview = computed(() => this.store.getReviewForBooking(this.booking()));

  readonly isEligibleForReview = computed(() => {
    const bk = this.booking();
    if (!bk) return false;
    const raw = (bk.backendStatus ?? '').toLowerCase();
    return bk.status === 'completed' || raw === 'completed' || raw === 'delivered';
  });

  readonly reviewForm = new FormGroup({
    comment: new FormControl('', [Validators.required, Validators.minLength(5)]),
  });

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const nextId = params.get('bookingId') ?? '';
      if (nextId && nextId !== this.bookingId()) {
        this.bookingId.set(nextId);
        this.submitError.set(null);
        this.justSubmitted.set(false);
        void this.loadState(nextId);
      }
    });
    const id = this.bookingId();
    if (id) {
      void this.loadState(id);
    }
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.routeSub = null;
  }

  private async loadState(id: string): Promise<void> {
    if (!this.store.customerApi.hasLiveSession()) return;
    this.loadingInitial.set(true);
    try {
      await Promise.allSettled([
        this.store.refreshBookingFromBackend(id),
        this.store.refreshReviewsFromBackend(),
      ]);
    } finally {
      this.loadingInitial.set(false);
    }
  }

  setRating(star: number): void {
    this.rating.set(star);
  }

  async submit(): Promise<void> {
    this.submitError.set(null);
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }
    if (this.submitting() || this.existingReview() || !this.isEligibleForReview()) return;

    this.submitting.set(true);
    try {
      const res = await this.store.submitReviewWithCustomerApi(
        this.bookingId(),
        this.rating(),
        this.reviewForm.value.comment ?? '',
      );
      if (!res.ok) {
        this.submitError.set(res.error ?? 'Unable to submit review.');
        return;
      }
      this.justSubmitted.set(true);
    } finally {
      this.submitting.set(false);
    }
  }
}
