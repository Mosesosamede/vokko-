import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-service-completion-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <app-vokko-header
        title="Service completion"
        [backRoute]="'/bookings/' + bookingId()"
      />

      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
            <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-3">
              <div class="w-16 h-16 rounded-full bg-[#FEF9E2] text-[#16834A] flex items-center justify-center mx-auto">
                <mat-icon class="!text-[36px] !w-9 !h-9">task_alt</mat-icon>
              </div>
              <h2 class="text-[22px] font-bold text-[#111113]">Service marked complete</h2>
              <p class="text-[14px] text-[#5E5E64]">
                {{ prov.name }} finished {{ bk.serviceName }} ({{ bk.reference }}).
              </p>
            </section>

            @if (bk.completionPhotos?.length) {
              <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-3">
                <h3 class="text-[15px] font-semibold text-[#111113]">Completion photos</h3>
                <div class="grid grid-cols-2 gap-2.5">
                  @for (img of bk.completionPhotos!; track $index) {
                    <img
                      [src]="img"
                      alt="Completed service photo"
                      referrerpolicy="no-referrer"
                      class="w-full aspect-[4/3] object-cover rounded-[12px] border border-[#E6E6DF]"
                    />
                  }
                </div>
              </section>
            }

            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 flex items-center justify-between">
              <span class="text-[14px] text-[#5E5E64]">Agreed amount</span>
              <span class="text-[18px] font-bold text-[#111113] tabular-nums">
                {{ store.formatNgn(bk.agreedPrice) }}
              </span>
            </section>

            <div class="p-4 rounded-[14px] bg-[#EAF3FD] flex items-start gap-3">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#2877C7] shrink-0 mt-0.5">
                info_outline
              </mat-icon>
              <p class="text-[13px] text-[#111113] leading-relaxed">
                What happens next: confirming marks this job complete, releases the final payout to your provider, and lets you leave a verified review.
              </p>
            </div>

            <div class="space-y-3 pt-1">
              <button
                type="button"
                (click)="confirmAndReview()"
                class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold transition-colors"
              >
                Confirm completion
              </button>
              <a
                [routerLink]="['/profile/support']"
                [queryParams]="{bookingRef: bk.reference}"
                class="w-full h-[52px] rounded-[14px] bg-white border border-[#FDECEC] text-[#D64545] text-[15px] font-semibold flex items-center justify-center"
              >
                Report an issue
              </a>
            </div>
          </main>
        }
      }
    </div>
  `,
})
export class ServiceCompletionPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  confirmAndReview(): void {
    this.store.confirmBookingCompletion(this.bookingId());
    this.router.navigate(['/bookings', this.bookingId(), 'review']);
  }
}
