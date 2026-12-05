import {ChangeDetectionStrategy, Component, computed, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ProviderBrand} from '../core/models';

@Component({
  selector: 'app-provider-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <button
      type="button"
      (click)="selectProvider.emit(provider().id)"
      class="w-full text-left bg-white border border-[#E6E6DF] rounded-[18px] p-4 shadow-[0_2px_10px_rgba(17,17,19,0.04)] hover:shadow-[0_8px_24px_rgba(17,17,19,0.08)] hover:border-[#FDE68A] active:scale-[0.99] transition-all flex items-start gap-3.5"
    >
      <div
        class="w-12 h-12 rounded-[14px] shrink-0 flex items-center justify-center font-extrabold text-[15px] text-[#8A5E00] border border-[#E6E6DF] shadow-xs"
        [style.background-color]="provider().brandTint"
      >
        {{ provider().initials }}
      </div>

      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <h3 class="text-[16px] font-semibold text-[#111113] truncate">
              {{ provider().name }}
            </h3>
            @if (provider().verified) {
              <mat-icon
                class="!text-[17px] !w-[17px] !h-[17px] text-[#8A5E00] shrink-0"
                title="Verified provider"
              >
                verified
              </mat-icon>
            }
          </div>
          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#919198] shrink-0">
            chevron_right
          </mat-icon>
        </div>

        <p class="text-[13px] text-[#5E5E64] mt-0.5 truncate">
          {{ provider().mainCategoryName }}
          @if (distanceLabel()) {
            <span aria-hidden="true"> · </span>
            <span class="tabular-nums">{{ distanceLabel() }}</span>
          }
        </p>

        <div class="flex items-center gap-2 mt-2 text-[13px] text-[#111113] tabular-nums">
          <span class="inline-flex items-center gap-1 font-bold text-[#9A630A] bg-[#FFF5DF] px-2 py-0.5 rounded-[8px]">
            <mat-icon class="!text-[14px] !w-[14px] !h-[14px] text-[#C78316]">star</mat-icon>
            {{ provider().rating.toFixed(1) }}
          </span>
          <span class="text-[#5E5E64]">({{ provider().reviewCount }})</span>
          <span class="text-[#919198]" aria-hidden="true">·</span>
          <span class="text-[#8A5E00] font-semibold truncate">View profile</span>
        </div>
      </div>
    </button>
  `,
})
export class ProviderCard {
  readonly provider = input.required<ProviderBrand>();
  readonly activeArea = input<string>('');
  readonly selectProvider = output<string>();

  readonly distanceLabel = computed(() => {
    const area = this.activeArea();
    if (!area) return '';
    const km = this.provider().distanceByArea[area];
    return typeof km === 'number' ? `${km.toFixed(1)} km away` : '';
  });
}
