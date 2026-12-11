import {ChangeDetectionStrategy, Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

@Component({
  selector: 'app-quantity-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div
      class="inline-flex items-center rounded-[12px] border border-[#DDDCD4] bg-white shadow-[0_1px_2px_rgba(17,17,19,0.03)]"
      [class.opacity-60]="disabled()"
      role="group"
      [attr.aria-label]="label() + ' quantity selector'"
    >
      <button
        type="button"
        [disabled]="disabled() || quantity() <= min()"
        (click)="decrement()"
        [attr.aria-label]="'Decrease ' + label() + ' quantity'"
        class="flex items-center justify-center text-[#111113] hover:bg-[#FEF6D8] active:bg-[#FDE68A]/60 rounded-l-[11px] transition-colors disabled:opacity-35 disabled:hover:bg-transparent"
        [class]="compact() ? 'w-8 h-8' : 'w-10 h-10'"
      >
        <mat-icon [class]="compact() ? '!text-[16px] !w-4 !h-4' : '!text-[18px] !w-[18px] !h-[18px]'">
          remove
        </mat-icon>
      </button>

      <input
        type="number"
        inputmode="numeric"
        [min]="min()"
        [max]="max()"
        step="1"
        [disabled]="disabled()"
        [value]="quantity()"
        (input)="onManualInput($event)"
        (blur)="onBlur($event)"
        [attr.aria-label]="label() + ' quantity'"
        class="text-center font-bold text-[#111113] bg-transparent tabular-nums focus:outline-none focus:bg-[#FEF6D8]/40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        [class]="compact() ? 'w-9 h-8 text-[13px]' : 'w-11 h-10 text-[14px]'"
      />

      <button
        type="button"
        [disabled]="disabled() || quantity() >= max()"
        (click)="increment()"
        [attr.aria-label]="'Increase ' + label() + ' quantity'"
        class="flex items-center justify-center text-[#111113] hover:bg-[#FEF6D8] active:bg-[#FDE68A]/60 rounded-r-[11px] transition-colors disabled:opacity-35 disabled:hover:bg-transparent"
        [class]="compact() ? 'w-8 h-8' : 'w-10 h-10'"
      >
        <mat-icon [class]="compact() ? '!text-[16px] !w-4 !h-4' : '!text-[18px] !w-[18px] !h-[18px]'">
          add
        </mat-icon>
      </button>
    </div>
  `,
})
export class QuantityStepper {
  readonly quantity = input<number>(0);
  readonly min = input<number>(0);
  readonly max = input<number>(999);
  readonly label = input<string>('item');
  readonly compact = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly quantityChange = output<number>();

  private clamp(val: number): number {
    if (!Number.isFinite(val)) return this.min();
    const floored = Math.floor(val);
    return Math.min(this.max(), Math.max(this.min(), floored));
  }

  decrement(): void {
    if (this.disabled()) return;
    const next = this.clamp(this.quantity() - 1);
    if (next !== this.quantity()) {
      this.quantityChange.emit(next);
    }
  }

  increment(): void {
    if (this.disabled()) return;
    const next = this.clamp(this.quantity() + 1);
    if (next !== this.quantity()) {
      this.quantityChange.emit(next);
    }
  }

  onManualInput(event: Event): void {
    if (this.disabled()) return;
    const el = event.target as HTMLInputElement;
    const raw = el.value.trim();
    if (raw === '') {
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const next = this.clamp(parsed);
    if (String(next) !== raw && parsed > this.max()) {
      el.value = String(next);
    }
    this.quantityChange.emit(next);
  }

  onBlur(event: Event): void {
    const el = event.target as HTMLInputElement;
    const raw = el.value.trim();
    if (raw === '') {
      const reset = this.min();
      el.value = String(reset);
      if (reset !== this.quantity()) {
        this.quantityChange.emit(reset);
      }
      return;
    }
    const next = this.clamp(Number(raw));
    el.value = String(next);
    if (next !== this.quantity()) {
      this.quantityChange.emit(next);
    }
  }
}
