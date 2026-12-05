import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-payment-methods-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Payment methods" backRoute="/wallet" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
        <div class="space-y-3">
          @for (pm of store.paymentMethods(); track pm.id) {
            <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-11 h-11 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                  <mat-icon>{{ pm.type === 'card' ? 'credit_card' : 'account_balance' }}</mat-icon>
                </div>
                <div class="min-w-0">
                  <p class="text-[15px] font-semibold text-[#111113] truncate">
                    {{ pm.brand }} •••• {{ pm.last4 }}
                  </p>
                  <p class="text-[12px] text-[#5E5E64]">
                    {{ pm.expiryOrBank }}
                    @if (pm.isDefault) {
                      <span class="text-[#8A5E00] font-semibold"> · Default</span>
                    }
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                @if (!pm.isDefault) {
                  <button
                    type="button"
                    (click)="store.setDefaultPaymentMethod(pm.id)"
                    class="min-h-[40px] px-2.5 text-[12px] font-semibold text-[#8A5E00] hover:bg-[#FEF6D8] rounded-lg"
                  >
                    Set default
                  </button>
                }
                @if (store.paymentMethods().length > 1) {
                  <button
                    type="button"
                    (click)="store.removePaymentMethod(pm.id)"
                    aria-label="Remove payment method"
                    class="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5E5E64] hover:text-[#D64545]"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">delete_outline</mat-icon>
                  </button>
                }
              </div>
            </article>
          }
        </div>

        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-4">
          <button
            type="button"
            (click)="showAddForm.set(!showAddForm())"
            class="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-[#8A5E00]"
          >
            <span class="inline-flex items-center gap-2">
              <mat-icon>add</mat-icon>
              <span>Add payment method</span>
            </span>
            <mat-icon>{{ showAddForm() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>

          @if (showAddForm()) {
            <form [formGroup]="form" (ngSubmit)="addMethod()" class="space-y-3 pt-2 border-t border-[#E6E6DF]">
              <p class="text-[12px] text-[#5E5E64]">
                Tokenized billing display only — raw card numbers and CVVs are never stored by blimi.
              </p>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="pm-type" class="block text-[12px] font-semibold text-[#111113] mb-1">Type</label>
                  <select
                    id="pm-type"
                    formControlName="type"
                    class="w-full h-[48px] px-3 rounded-[12px] border border-[#DDDCD4] bg-white text-[14px]"
                  >
                    <option value="card">Debit / Credit Card</option>
                    <option value="bank">Bank Account</option>
                  </select>
                </div>
                <div>
                  <label for="pm-brand" class="block text-[12px] font-semibold text-[#111113] mb-1">Provider / Bank</label>
                  <input
                    id="pm-brand"
                    type="text"
                    formControlName="brand"
                    placeholder="Mastercard or Access"
                    class="w-full h-[48px] px-3 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="pm-last4" class="block text-[12px] font-semibold text-[#111113] mb-1">Last 4 digits</label>
                  <input
                    id="pm-last4"
                    type="text"
                    maxlength="4"
                    formControlName="last4"
                    placeholder="9012"
                    class="w-full h-[48px] px-3 rounded-[12px] border border-[#DDDCD4] text-[14px] tabular-nums"
                  />
                </div>
                <div>
                  <label for="pm-expiry" class="block text-[12px] font-semibold text-[#111113] mb-1">Expiry or bank note</label>
                  <input
                    id="pm-expiry"
                    type="text"
                    formControlName="expiryOrBank"
                    placeholder="Expires 11/29"
                    class="w-full h-[48px] px-3 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>

              <button
                type="submit"
                class="w-full h-[48px] rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold"
              >
                Save payment method
              </button>
            </form>
          }
        </section>
      </main>
    </div>
  `,
})
export class PaymentMethodsPage {
  readonly store = inject(VokkoStore);
  readonly showAddForm = signal(false);

  readonly form = new FormGroup({
    type: new FormControl<'card' | 'bank'>('card', {nonNullable: true}),
    brand: new FormControl('', [Validators.required]),
    last4: new FormControl('', [Validators.required, Validators.minLength(4), Validators.maxLength(4)]),
    expiryOrBank: new FormControl('', [Validators.required]),
  });

  addMethod(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.store.addPaymentMethod({
      type: v.type,
      brand: v.brand ?? 'Card',
      label: v.type === 'card' ? `${v.brand} Card` : `${v.brand} Bank`,
      last4: v.last4 ?? '0000',
      expiryOrBank: v.expiryOrBank ?? '',
      isDefault: false,
    });
    this.form.reset({type: 'card'});
    this.showAddForm.set(false);
  }
}
