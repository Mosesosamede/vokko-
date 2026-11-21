import {Location} from '@angular/common';
import {ChangeDetectionStrategy, Component, inject, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';

@Component({
  selector: 'app-vokko-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <header
      class="sticky top-0 z-30 bg-[#F8FAF9]/95 backdrop-blur-md border-b border-[#E8EEEB]"
    >
      <div class="max-w-6xl mx-auto px-5 lg:px-8 h-14 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          @if (showBack()) {
            <button
              type="button"
              (click)="onBack()"
              aria-label="Go back"
              class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#17211D] hover:bg-[#E6F4EF] active:scale-95 transition-all"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">arrow_back</mat-icon>
            </button>
          }
          <div class="min-w-0">
            <h1 class="text-[17px] font-semibold text-[#17211D] truncate leading-tight">
              {{ title() }}
            </h1>
            @if (subtitle()) {
              <p class="text-[12px] text-[#75827C] truncate">{{ subtitle() }}</p>
            }
          </div>
        </div>

        @if (rightIcon() || rightLabel()) {
          <button
            type="button"
            (click)="rightAction.emit()"
            class="min-h-[44px] px-3 flex items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold text-[#087F5B] hover:bg-[#E6F4EF] transition-colors shrink-0 whitespace-nowrap"
          >
            @if (rightIcon()) {
              <mat-icon class="!text-[20px] !w-5 !h-5">{{ rightIcon() }}</mat-icon>
            }
            @if (rightLabel()) {
              <span>{{ rightLabel() }}</span>
            }
          </button>
        }
      </div>
    </header>
  `,
})
export class VokkoHeader {
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly showBack = input<boolean>(true);
  readonly backRoute = input<string | null>(null);
  readonly rightIcon = input<string>('');
  readonly rightLabel = input<string>('');

  readonly backClick = output<void>();
  readonly rightAction = output<void>();

  onBack(): void {
    this.backClick.emit();
    const target = this.backRoute();
    if (target) {
      this.router.navigateByUrl(target);
      return;
    }
    this.location.back();
  }
}
