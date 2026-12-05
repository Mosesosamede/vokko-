import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-legal-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header [title]="title()" backRoute="/profile" />

      <main class="max-w-2xl mx-auto px-5 py-6">
        <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4 text-[14px] text-[#111113] leading-relaxed">
          @if (docType() === 'privacy') {
            <h2 class="text-[18px] font-bold">blimi Privacy Policy</h2>
            <p class="text-[#5E5E64]">
              We collect only the service details, saved addresses, and contact information needed to match your requests with trusted professionals.
            </p>
            <p class="text-[#5E5E64]">
              Exact street addresses are revealed to a provider only after you accept their offer. Payment card details are tokenized by licensed payment processors and never stored directly on blimi servers.
            </p>
          } @else {
            <h2 class="text-[18px] font-bold">blimi Terms of Service</h2>
            <p class="text-[#5E5E64]">
              blimi connects customers with independent professionals and registered service companies. Submitting a service request invites providers to accept your proposed budget or submit an offer.
            </p>
            <p class="text-[#5E5E64]">
              Bookings are confirmed once you accept an offer. Cancellations prior to provider dispatch are eligible for full refund back to your original payment method.
            </p>
          }
        </article>
      </main>
    </div>
  `,
})
export class LegalPage {
  private readonly route = inject(ActivatedRoute);
  readonly docType = signal(this.route.snapshot.paramMap.get('doc') ?? 'terms');
  readonly title = computed(() =>
    this.docType() === 'privacy' ? 'Privacy policy' : 'Terms and conditions',
  );

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.docType.set(p.get('doc') ?? 'terms');
    });
  }
}
