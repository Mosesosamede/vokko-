import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-negotiation-history-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-28">
      <app-vokko-header
        title="Negotiation history"
        [subtitle]="provider()?.name ?? ''"
        [backRoute]="'/requests/' + requestId() + '/offers/' + offerId()"
      />

      @if (offer(); as off) {
        <main class="max-w-2xl mx-auto px-5 py-6 space-y-4">
          @for (entry of off.history; track entry.id) {
            <div
              class="flex flex-col"
              [class]="entry.sender === 'customer' ? 'items-end' : 'items-start'"
            >
              <div
                class="max-w-[86%] rounded-[16px] p-4 space-y-1.5 border"
                [class]="
                  entry.sender === 'customer'
                    ? 'bg-[#E6F4EF] border-[#B7E4D4] text-[#17211D]'
                    : 'bg-white border-[#E8EEEB] text-[#17211D]'
                "
              >
                <div class="flex items-center justify-between gap-4 text-[12px]">
                  <span class="font-semibold text-[#066447]">{{ entry.senderName }}</span>
                  <span class="text-[#75827C] tabular-nums">{{ entry.timestamp }}</span>
                </div>

                <p class="text-[20px] font-extrabold text-[#17211D] tabular-nums">
                  {{ store.formatNgn(entry.amount) }}
                </p>

                <p class="text-[14px] text-[#17211D] leading-relaxed">
                  {{ entry.message }}
                </p>

                <p class="text-[11px] font-semibold text-[#75827C] capitalize">
                  Status: {{ entry.status }}
                </p>
              </div>
            </div>
          }
        </main>

        @if (off.status !== 'accepted') {
          <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EEEB] px-5 py-3.5 pb-safe">
            <div class="max-w-2xl mx-auto flex items-center gap-3">
              <a
                [routerLink]="['/requests', requestId(), 'offers', offerId(), 'counter']"
                class="flex-1 h-[52px] rounded-[14px] border border-[#DCE8E2] text-[#087F5B] text-[15px] font-semibold flex items-center justify-center"
              >
                Counteroffer
              </a>
              <button
                type="button"
                (click)="acceptCurrentOffer()"
                class="flex-[1.3] h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold"
              >
                Accept {{ store.formatNgn(off.proposedPrice) }}
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class NegotiationHistoryPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly requestId = signal(this.route.snapshot.paramMap.get('requestId') ?? '');
  readonly offerId = signal(this.route.snapshot.paramMap.get('offerId') ?? '');

  readonly offer = computed(() => this.store.getOffer(this.offerId()));
  readonly provider = computed(() => {
    const off = this.offer();
    return off ? this.store.getProvider(off.providerId) : undefined;
  });

  acceptCurrentOffer(): void {
    const booking = this.store.acceptOffer(this.offerId());
    if (!booking) return;
    this.router.navigate(['/requests', this.requestId(), 'accepted', booking.id]);
  }
}
