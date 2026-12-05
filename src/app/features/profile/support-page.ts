import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-support-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-14">
      <app-vokko-header title="Support & help" backRoute="/profile" />

      <main class="max-w-2xl mx-auto px-5 py-6 space-y-6">
        <!-- FAQs -->
        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
          <h2 class="text-[17px] font-semibold text-[#17211D]">Frequently asked questions</h2>
          <div class="divide-y divide-[#E8EEEB]">
            @for (faq of faqs; track faq.q; let idx = $index) {
              <div class="py-2.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  (click)="toggleFaq(idx)"
                  class="w-full min-h-[44px] flex items-center justify-between gap-3 text-left text-[14px] font-semibold text-[#17211D]"
                >
                  <span>{{ faq.q }}</span>
                  <mat-icon class="text-[#75827C] shrink-0">
                    {{ openFaq() === idx ? 'expand_less' : 'expand_more' }}
                  </mat-icon>
                </button>
                @if (openFaq() === idx) {
                  <p class="text-[13px] text-[#75827C] leading-relaxed pb-2">{{ faq.a }}</p>
                }
              </div>
            }
          </div>
        </section>

        <!-- Submit a ticket -->
        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-4">
          <h2 class="text-[17px] font-semibold text-[#17211D]">Submit a support ticket</h2>

          @if (submittedNotice()) {
            <div class="p-3.5 rounded-[12px] bg-[#E9F7EF] text-[#16834A] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">check_circle</mat-icon>
              <span>Your support ticket has been logged. Our team will respond shortly.</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="submitTicket()" class="space-y-3.5">
            <div>
              <label for="sup-subject" class="block text-[12px] font-semibold text-[#17211D] mb-1">Subject</label>
              <input
                id="sup-subject"
                type="text"
                formControlName="subject"
                placeholder="e.g. Issue with completed service or billing"
                class="w-full h-[52px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
              />
            </div>

            <div>
              <label for="sup-ref" class="block text-[12px] font-semibold text-[#17211D] mb-1">
                Booking reference (optional)
              </label>
              <input
                id="sup-ref"
                type="text"
                formControlName="bookingReference"
                placeholder="Enter booking reference"
                class="w-full h-[52px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px] tabular-nums"
              />
            </div>

            <div>
              <label for="sup-desc" class="block text-[12px] font-semibold text-[#17211D] mb-1">How can we help?</label>
              <textarea
                id="sup-desc"
                rows="3"
                formControlName="description"
                placeholder="Describe what happened so our team can investigate."
                class="w-full p-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
              ></textarea>
            </div>

            <button
              type="submit"
              class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold"
            >
              Submit ticket
            </button>
          </form>
        </section>

        <!-- Existing tickets -->
        <section class="space-y-3">
          <h2 class="text-[17px] font-semibold text-[#17211D]">
            Your tickets ({{ store.tickets().length }})
          </h2>
          @for (tkt of store.tickets(); track tkt.id) {
            <article class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[12px] font-semibold text-[#75827C] tabular-nums">
                  {{ tkt.reference }}
                  @if (tkt.bookingReference) {
                    <span> · {{ tkt.bookingReference }}</span>
                  }
                </span>
                <span
                  class="text-[12px] font-semibold capitalize"
                  [class]="tkt.status === 'resolved' ? 'text-[#16834A]' : 'text-[#2877C7]'"
                >
                  {{ tkt.status }}
                </span>
              </div>
              <h3 class="text-[15px] font-semibold text-[#17211D]">{{ tkt.subject }}</h3>
              <p class="text-[13px] text-[#75827C]">{{ tkt.description }}</p>
            </article>
          }
        </section>
      </main>
    </div>
  `,
})
export class SupportPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly openFaq = signal<number | null>(0);
  readonly submittedNotice = signal(false);

  readonly faqs = [
    {
      q: 'How does setting my own budget work?',
      a: 'You propose what you want to pay for your service request. Eligible professionals can accept your budget or send a counteroffer you can review and negotiate.',
    },
    {
      q: 'When am I charged for a booking?',
      a: 'Submitting a request is free. You only pay after accepting an offer and confirming your provider.',
    },
    {
      q: 'Are independent professionals and companies vetted?',
      a: 'Providers marked with the verified badge have completed identity, service quality, and business verification checks.',
    },
  ];

  readonly form = new FormGroup({
    subject: new FormControl('', [Validators.required]),
    bookingReference: new FormControl(''),
    description: new FormControl('', [Validators.required]),
  });

  constructor() {
    const ref = this.route.snapshot.queryParamMap.get('bookingRef');
    if (ref) {
      this.form.controls.bookingReference.setValue(ref);
      this.form.controls.subject.setValue(`Issue with booking ${ref}`);
    }
  }

  toggleFaq(idx: number): void {
    this.openFaq.update((curr) => (curr === idx ? null : idx));
  }

  submitTicket(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.store.submitSupportTicket(
      v.subject ?? '',
      v.description ?? '',
      v.bookingReference ?? undefined,
    );
    this.form.reset();
    this.submittedNotice.set(true);
  }
}
