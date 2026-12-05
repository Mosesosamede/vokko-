import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-review-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-16">
      <app-vokko-header
        title="Rate your experience"
        [backRoute]="'/bookings/' + bookingId()"
      />

      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <main class="max-w-xl mx-auto px-5 py-6 space-y-6">
            @if (bk.status !== 'completed') {
              <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-6 text-center space-y-3">
                <p class="text-[15px] font-semibold text-[#17211D]">
                  Reviews open once a booking is completed.
                </p>
                <button
                  type="button"
                  (click)="goBackToBooking()"
                  class="h-12 px-5 rounded-[12px] bg-[#087F5B] text-white text-[14px] font-semibold"
                >
                  Return to booking
                </button>
              </div>
            } @else {
              <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 flex items-center gap-3.5">
                <div
                  class="w-12 h-12 rounded-[12px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[15px] text-[#087F5B]"
                  [style.background-color]="prov.brandTint"
                >
                  {{ prov.initials }}
                </div>
                <div>
                  <h2 class="text-[17px] font-bold text-[#17211D]">{{ prov.name }}</h2>
                  <p class="text-[13px] text-[#75827C]">{{ bk.serviceName }} · {{ bk.reference }}</p>
                </div>
              </section>

              <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5">
                <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 text-center space-y-3">
                  <p class="text-[14px] font-semibold text-[#17211D]">How did it go?</p>
                  <div class="flex items-center justify-center gap-2">
                    @for (star of [1, 2, 3, 4, 5]; track star) {
                      <button
                        type="button"
                        (click)="rating.set(star)"
                        [attr.aria-label]="star + ' stars'"
                        class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-transform active:scale-90"
                      >
                        <mat-icon
                          class="!text-[34px] !w-[34px] !h-[34px]"
                          [class]="star <= rating() ? 'text-[#C78316]' : 'text-[#DCE8E2]'"
                        >
                          star
                        </mat-icon>
                      </button>
                    }
                  </div>
                </div>

                <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2">
                  <label for="review-comment" class="block text-[13px] font-semibold text-[#17211D]">
                    Write your review
                  </label>
                  <textarea
                    id="review-comment"
                    rows="4"
                    formControlName="comment"
                    placeholder="Share punctuality, care quality, and overall satisfaction."
                    class="w-full p-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px]"
                  ></textarea>
                  @if (form.controls.comment.touched && form.controls.comment.invalid) {
                    <p class="text-[12px] text-[#D64545]">Please write a brief review.</p>
                  }
                </div>

                <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p class="text-[14px] font-semibold text-[#17211D]">Add photo (optional)</p>
                    <p class="text-[12px] text-[#75827C]">
                      {{ uploadedPhoto() ? '1 photo attached' : 'Show the completed work' }}
                    </p>
                  </div>
                  <label class="min-h-[44px] px-3.5 rounded-[12px] bg-[#E6F4EF] text-[#087F5B] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">photo_camera</mat-icon>
                    <span>Upload</span>
                    <input type="file" accept="image/*" class="hidden" (change)="onPhoto($event)" />
                  </label>
                </div>

                @if (errorMessage()) {
                  <div class="p-3.5 rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[13px] flex items-center gap-2">
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">error_outline</mat-icon>
                    <span>{{ errorMessage() }}</span>
                  </div>
                }

                <button
                  type="submit"
                  [disabled]="submitting()"
                  class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">send</mat-icon>
                  <span>{{ submitting() ? 'Submitting...' : 'Submit review' }}</span>
                </button>
              </form>
            }
          </main>
        }
      }
    </div>
  `,
})
export class ReviewPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly rating = signal(5);
  readonly uploadedPhoto = signal<string | undefined>(undefined);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly form = new FormGroup({
    comment: new FormControl('', [Validators.required, Validators.minLength(5)]),
  });

  onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.uploadedPhoto.set(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    try {
      const res = await this.store.submitReviewWithCustomerApi(
        this.bookingId(),
        this.rating(),
        this.form.value.comment ?? '',
        this.uploadedPhoto(),
      );
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to submit review.');
        return;
      }
      await this.router.navigate(['/bookings', this.bookingId()]);
    } finally {
      this.submitting.set(false);
    }
  }

  goBackToBooking(): void {
    this.router.navigate(['/bookings', this.bookingId()]);
  }
}
