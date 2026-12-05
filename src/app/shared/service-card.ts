import {ChangeDetectionStrategy, Component, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ServiceItem} from '../core/models';

@Component({
  selector: 'app-service-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <article
      class="group bg-white border border-[#E6E6DF] hover:border-[#FDE68A] rounded-[20px] overflow-hidden shadow-[0_3px_12px_rgba(17,17,19,0.04)] hover:shadow-[0_10px_26px_rgba(17,17,19,0.08)] transition-all flex flex-col h-full"
    >
      <div class="relative aspect-[4/3] bg-[#FEF6D8] overflow-hidden">
        @if (!imgFailed()) {
          <img
            [src]="service().image"
            [alt]="service().name"
            referrerpolicy="no-referrer"
            (error)="imgFailed.set(true)"
            class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        } @else {
          <div class="w-full h-full flex flex-col items-center justify-center text-[#8A5E00] p-4">
            <mat-icon class="!text-[36px] !w-9 !h-9">cleaning_services</mat-icon>
            <span class="text-[12px] font-semibold mt-1 text-center">{{ service().name }}</span>
          </div>
        }
        <span
          class="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-[9px] bg-white/92 backdrop-blur-sm text-[11px] font-semibold text-[#111113] shadow-sm inline-flex items-center gap-1"
        >
          <mat-icon class="!text-[13px] !w-[13px] !h-[13px] text-[#8A5E00]">schedule</mat-icon>
          <span>{{ service().durationEstimate }}</span>
        </span>
      </div>

      <div class="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <h3 class="text-[16px] font-semibold text-[#111113] leading-snug">
            {{ service().name }}
          </h3>
          <p class="text-[13px] text-[#5E5E64] mt-1 line-clamp-2 leading-relaxed">
            {{ service().shortDescription }}
          </p>
        </div>

        <div class="pt-2.5 border-t border-[#E6E6DF] flex items-center justify-between gap-2">
          <div class="min-w-0">
            @if (service().startingPrice) {
              <p class="text-[11px] text-[#5E5E64]">From</p>
              <p class="text-[15px] font-bold text-[#111113] tabular-nums">
                ₦{{ service().startingPrice!.toLocaleString('en-NG') }}
              </p>
            } @else {
              <p class="text-[12px] font-medium text-[#5E5E64]">
                {{ service().durationEstimate }}
              </p>
            }
          </div>

          <button
            type="button"
            (click)="book.emit(service())"
            class="min-h-[42px] px-4 rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] active:scale-[0.98] text-black text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 shadow-[0_2px_8px_rgba(245,184,0,0.22)] inline-flex items-center gap-1"
          >
            <span>Book</span>
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
          </button>
        </div>
      </div>
    </article>
  `,
})
export class ServiceCard {
  readonly service = input.required<ServiceItem>();
  readonly book = output<ServiceItem>();
  readonly imgFailed = signal(false);
}
