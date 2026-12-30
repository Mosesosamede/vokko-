import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-support-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Support & disputes" backRoute="/profile" />

      <main class="max-w-2xl mx-auto px-5 py-6 space-y-6">
        <!-- FAQs -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#111113]">Frequently asked questions</h2>
          <div class="divide-y divide-[#E6E6DF]">
            @for (faq of faqs; track faq.q; let idx = $index) {
              <div class="py-2.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  (click)="toggleFaq(idx)"
                  class="w-full min-h-[44px] flex items-center justify-between gap-3 text-left text-[14px] font-semibold text-[#111113]"
                >
                  <span>{{ faq.q }}</span>
                  <mat-icon class="text-[#5E5E64] shrink-0">
                    {{ openFaq() === idx ? 'expand_less' : 'expand_more' }}
                  </mat-icon>
                </button>
                @if (openFaq() === idx) {
                  <p class="text-[13px] text-[#5E5E64] leading-relaxed pb-2">{{ faq.a }}</p>
                }
              </div>
            }
          </div>
        </section>

        <!-- Open a real booking dispute -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4">
          <div>
            <h2 class="text-[17px] font-semibold text-[#111113]">Open a booking dispute</h2>
            <p class="text-[13px] text-[#5E5E64] mt-0.5">
              Report damaged, missing, or incomplete service on an existing booking.
            </p>
          </div>

          @if (submittedDisputeId()) {
            <div role="status" class="p-3.5 rounded-[12px] bg-[#FEF9E2] border border-[#FDE68A] text-[#16834A] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">check_circle</mat-icon>
              <span>
                Dispute {{ submittedDisputeId() }} submitted to backend review. Provider payout is frozen while reviewed.
              </span>
            </div>
          }

          @if (errorMessage()) {
            <div role="alert" class="p-3.5 rounded-[12px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">error_outline</mat-icon>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          @if (store.bookings().length > 0) {
            <form [formGroup]="form" (ngSubmit)="submitDispute()" class="space-y-3.5">
              <div>
                <label for="disp-booking" class="block text-[12px] font-semibold text-[#111113] mb-1">
                  Related booking
                </label>
                <select
                  id="disp-booking"
                  formControlName="bookingId"
                  class="w-full h-[52px] px-3.5 rounded-[12px] border border-[#DDDCD4] bg-white text-[14px] text-[#111113]"
                >
                  <option value="">Select a booking...</option>
                  @for (bk of store.bookings(); track bk.id) {
                    <option [value]="bk.id">
                      {{ bk.reference }} · {{ bk.serviceName }} ({{ bk.scheduledDate || bk.createdAt }})
                    </option>
                  }
                </select>
              </div>

              <div>
                <label for="disp-category" class="block text-[12px] font-semibold text-[#111113] mb-1">
                  Dispute category
                </label>
                <select
                  id="disp-category"
                  formControlName="reason"
                  class="w-full h-[52px] px-3.5 rounded-[12px] border border-[#DDDCD4] bg-white text-[14px] text-[#111113]"
                >
                  @for (cat of disputeCategories; track cat.value) {
                    <option [value]="cat.value">{{ cat.label }}</option>
                  }
                </select>
              </div>

              @if (form.controls.reason.value === 'other') {
                <div>
                  <label for="disp-custom-reason" class="block text-[12px] font-semibold text-[#111113] mb-1">
                    Specify reason
                  </label>
                  <input
                    id="disp-custom-reason"
                    type="text"
                    formControlName="customReason"
                    placeholder="Briefly state the issue"
                    class="w-full h-[52px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              }

              <div>
                <label for="disp-desc" class="block text-[12px] font-semibold text-[#111113] mb-1">
                  What happened?
                </label>
                <textarea
                  id="disp-desc"
                  rows="3"
                  formControlName="description"
                  placeholder="Describe the issue clearly for support review."
                  class="w-full p-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                ></textarea>
                <p class="text-[11px] text-[#5E5E64] mt-1">
                  Note: Dispute photo/file uploads require backend attachment support; include item and order details in your description.
                </p>
              </div>

              <button
                type="submit"
                [disabled]="submitting()"
                class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold disabled:opacity-60"
              >
                {{ submitting() ? 'Submitting dispute...' : 'Submit dispute' }}
              </button>
            </form>
          } @else {
            <div class="p-4 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[13px] text-[#5E5E64] space-y-2">
              <p>You do not have any bookings loaded yet to open a dispute against.</p>
              <a routerLink="/bookings" class="inline-flex font-semibold text-[#8A5E00] hover:underline">
                View bookings
              </a>
            </div>
          }
        </section>

        <!-- Session-submitted disputes -->
        @if (store.disputes().length > 0) {
          <section class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-[17px] font-semibold text-[#111113]">
                Submitted booking disputes ({{ store.disputes().length }})
              </h2>
            </div>
            @for (disp of store.disputes(); track disp.id) {
              <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[12px] font-semibold text-[#5E5E64] tabular-nums">
                    {{ disp.id }} · {{ disp.bookingReference }}
                  </span>
                  <span class="text-[12px] font-semibold text-[#8A5E00]">
                    {{ disp.statusLabel }}
                  </span>
                </div>
                <h3 class="text-[15px] font-semibold text-[#111113] capitalize">
                  {{ disp.reason.replaceAll('_', ' ') }}
                </h3>
                <p class="text-[13px] text-[#5E5E64]">{{ disp.description }}</p>
              </article>
            }
          </section>
        }

        <!-- Honest unsupported general support notice -->
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-2">
          <div class="flex items-center gap-2 text-[#111113]">
            <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00]">info_outline</mat-icon>
            <h2 class="text-[16px] font-semibold">General support desk</h2>
          </div>
          <p class="text-[13px] text-[#5E5E64] leading-relaxed">
            General non-booking support tickets, dispute history sync, and live support chat require backend customer-support endpoints that are not enabled yet. For booking issues, use the dispute form above.
          </p>
        </section>
      </main>
    </div>
  `,
})
export class SupportPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly openFaq = signal<number | null>(0);
  readonly submitting = signal(false);
  readonly submittedDisputeId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly disputeCategories = [
    {value: 'item_damaged', label: 'Damaged item'},
    {value: 'missing_items', label: 'Missing items'},
    {value: 'service_quality', label: 'Service quality issue'},
    {value: 'late_delivery', label: 'Late or missed pickup / delivery'},
    {value: 'billing_issue', label: 'Billing or charge discrepancy'},
    {value: 'other', label: 'Other issue'},
  ];

  readonly faqs = [
    {
      q: 'How are platform and delivery charges calculated?',
      a: 'All platform charges, service prices, and pickup or return fees are calculated on the server and shown in your checkout preview before you pay.',
    },
    {
      q: 'When am I charged for a booking?',
      a: 'Submitting a service request is free. Payment only runs after you choose an eligible provider offer and proceed to checkout.',
    },
    {
      q: 'How do disputes work?',
      a: 'Opening a dispute on a booking notifies backend operations and pauses provider settlement until your case is reviewed.',
    },
  ];

  readonly form = new FormGroup({
    bookingId: new FormControl('', [Validators.required]),
    reason: new FormControl('item_damaged', [Validators.required]),
    customReason: new FormControl(''),
    description: new FormControl('', [Validators.required, Validators.minLength(5)]),
  });

  constructor() {
    const ref = this.route.snapshot.queryParamMap.get('bookingRef')?.trim();
    if (ref) {
      const match = this.store.bookings().find(
        (b) => b.reference === ref || b.id === ref || b.backendBookingId === ref,
      );
      if (match) {
        this.form.controls.bookingId.setValue(match.id);
      }
    }
  }

  toggleFaq(idx: number): void {
    this.openFaq.update((curr) => (curr === idx ? null : idx));
  }

  async submitDispute(): Promise<void> {
    if (this.submitting()) return;
    this.errorMessage.set(null);
    this.submittedDisputeId.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage.set('Select a booking, category, and description (min. 5 characters).');
      return;
    }

    const v = this.form.getRawValue();
    const resolvedReason =
      v.reason === 'other'
        ? (v.customReason ?? '').trim() || ''
        : (v.reason ?? 'item_damaged').trim();
    if (!resolvedReason) {
      this.errorMessage.set('Please specify your reason when choosing Other.');
      return;
    }

    this.submitting.set(true);
    try {
      const res = await this.store.openDisputeWithCustomerApi(
        v.bookingId ?? '',
        resolvedReason,
        (v.description ?? '').trim(),
      );
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to submit booking dispute.');
        return;
      }
      this.submittedDisputeId.set(res.dispute?.id ?? 'recorded');
      this.form.reset({
        bookingId: '',
        reason: 'item_damaged',
        customReason: '',
        description: '',
      });
    } finally {
      this.submitting.set(false);
    }
  }
}
