import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-counteroffer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-12">
      <app-vokko-header
        title="Submit counteroffer"
        [backRoute]="'/requests/' + requestId() + '/offers/' + offerId()"
      />

      @if (offer(); as off) {
        <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
          <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-center justify-between">
            <div>
              <p class="text-[12px] font-semibold text-[#75827C]">Current offer from {{ provider()?.name }}</p>
              <p class="text-[22px] font-extrabold text-[#17211D] tabular-nums mt-0.5">
                {{ store.formatNgn(off.proposedPrice) }}
              </p>
            </div>
            <a
              [routerLink]="['/requests', requestId(), 'offers', offerId(), 'history']"
              class="min-h-[44px] px-3 text-[13px] font-semibold text-[#087F5B] inline-flex items-center"
            >
              History
            </a>
          </section>

          <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-3">
              <label for="counter-amount" class="block text-[12px] font-semibold text-[#17211D]">
                Your proposed new amount (NGN)
              </label>
              <div class="flex items-center gap-2 border-b-2 border-[#087F5B] pb-2">
                <span class="text-[22px] font-bold text-[#75827C]">₦</span>
                <input
                  id="counter-amount"
                  type="number"
                  formControlName="amount"
                  class="w-full text-[28px] font-extrabold text-[#17211D] tabular-nums bg-transparent focus:outline-none"
                />
              </div>
              @if (form.controls.amount.touched && form.controls.amount.invalid) {
                <p class="text-[12px] text-[#D64545]">Enter a valid amount of at least ₦3,000.</p>
              }
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2">
              <label for="counter-message" class="block text-[12px] font-semibold text-[#17211D]">
                Message to provider (optional)
              </label>
              <textarea
                id="counter-message"
                rows="3"
                formControlName="message"
                placeholder="Explain your proposed price or scope adjustment"
                class="w-full p-3 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px]"
              ></textarea>
            </div>

            <div class="p-4 rounded-[14px] bg-[#FFF5DF] flex items-start gap-3">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#C78316] shrink-0 mt-0.5">
                info_outline
              </mat-icon>
              <p class="text-[13px] text-[#17211D] leading-relaxed">
                The provider must review and accept your proposed amount before a booking is confirmed.
              </p>
            </div>

            <button
              type="submit"
              class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
            >
              Submit counteroffer
            </button>
          </form>
        </main>
      }
    </div>
  `,
})
export class CounterofferPage {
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

  readonly form = new FormGroup({
    amount: new FormControl(0, [Validators.required, Validators.min(3000)]),
    message: new FormControl(''),
  });

  constructor() {
    const off = this.offer();
    if (off) {
      this.form.controls.amount.setValue(Math.max(3000, off.proposedPrice - 2000));
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    this.store.submitCounteroffer(this.offerId(), Number(val.amount), val.message ?? '');
    this.router.navigate([
      '/requests',
      this.requestId(),
      'offers',
      this.offerId(),
      'history',
    ]);
  }
}
