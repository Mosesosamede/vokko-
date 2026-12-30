import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-counteroffer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-12">
      <app-vokko-header
        title="Offer pricing"
        [backRoute]="'/requests/' + requestId() + '/offers/' + offerId()"
      />

      <main class="max-w-xl mx-auto px-5 py-10">
        <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-3">
          <mat-icon class="!text-[36px] !w-9 !h-9 text-[#8A5E00]">info_outline</mat-icon>
          <h1 class="text-[18px] font-bold text-[#111113]">Fixed provider catalogue pricing</h1>
          <p class="text-[14px] text-[#5E5E64] leading-relaxed">
            Custom quotations and counteroffers are not used on this booking flow. Review matched provider offers and select the option that works best for you.
          </p>
          <a
            [routerLink]="['/requests', requestId(), 'offers']"
            class="inline-flex items-center justify-center h-11 px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold"
          >
            Back to matched offers
          </a>
        </section>
      </main>
    </div>
  `,
})
export class CounterofferPage {
  private readonly route = inject(ActivatedRoute);
  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly offerId = signal(this.route.snapshot.paramMap.get('offerId') ?? '');
}

