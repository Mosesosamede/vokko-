import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {LogisticsTrackingSection} from '../../shared/logistics-tracking-section';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-job-progress-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, ProviderCallModal, LogisticsTrackingSection],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <app-vokko-header
        title="Live job progress"
        [subtitle]="booking()?.reference ?? ''"
        [backRoute]="'/bookings/' + bookingId()"
      />

      @if (booking(); as bk) {
        <main class="max-w-2xl mx-auto px-5 py-6 space-y-5">
          @if (provider(); as prov) {
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="w-11 h-11 rounded-[12px] border border-[#E6E6DF] flex items-center justify-center font-bold text-[14px] text-[#8A5E00] shrink-0"
                  [style.background-color]="prov.brandTint"
                >
                  {{ prov.initials }}
                </div>
                <div class="min-w-0">
                  <p class="text-[15px] font-semibold text-[#111113] truncate">{{ prov.name }}</p>
                  <p class="text-[12px] text-[#5E5E64] tabular-nums">{{ prov.phone }}</p>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <a
                  [routerLink]="['/bookings', bk.id, 'chat']"
                  class="h-10 px-3 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">chat</mat-icon>
                  <span>Chat</span>
                </a>
                <button
                  type="button"
                  (click)="showCallModal.set(true)"
                  class="h-10 px-3 rounded-[11px] bg-white border border-[#E4DFC8] text-[#111113] text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#8A5E00]">call</mat-icon>
                  <span>Call</span>
                </button>
              </div>
            </section>
          }

          <!-- Show live location area update ONLY when live location sharing is enabled -->
          @if (bk.liveLocationEnabled && bk.liveLocationNote) {
            <section class="bg-white border border-[#FDE68A] rounded-[20px] p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2 text-[#8A5E00]">
                  <mat-icon class="!text-[20px] !w-5 !h-5">near_me</mat-icon>
                  <span class="text-[14px] font-bold">Live arrival update</span>
                </div>
                <span class="text-[12px] font-semibold text-[#5E5E64]">Sharing active</span>
              </div>

              <div class="rounded-[14px] bg-[#FEF6D8] p-4 flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-[#F5B800] text-black flex items-center justify-center shrink-0">
                  <mat-icon>directions_car</mat-icon>
                </div>
                <p class="text-[14px] font-medium text-[#111113]">
                  {{ bk.liveLocationNote }}
                </p>
              </div>
            </section>
          }

          @if (provider(); as prov) {
            <app-logistics-tracking-section [booking]="bk" [provider]="prov" />
          }

          <!-- 6-step timeline -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-5">
            <div>
              <h2 class="text-[18px] font-bold text-[#111113]">{{ bk.serviceName }}</h2>
              <p class="text-[13px] text-[#5E5E64] mt-0.5">
                {{ provider()?.name }} · {{ bk.address.area }}
              </p>
            </div>

            <div class="space-y-4">
              @for (step of bk.progressSteps; track step.key; let isLast = $last) {
                <div class="flex gap-3.5">
                  <div class="flex flex-col items-center">
                    <div
                      class="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      [class]="
                        step.completed
                          ? 'bg-[#F5B800] text-black'
                          : 'bg-[#FAFAF7] border border-[#E6E6DF] text-[#919198]'
                      "
                    >
                      <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">
                        {{ step.completed ? 'check' : 'schedule' }}
                      </mat-icon>
                    </div>
                    @if (!isLast) {
                      <div
                        class="w-0.5 flex-1 my-1 min-h-[20px]"
                        [class]="step.completed ? 'bg-[#F5B800]' : 'bg-[#E6E6DF]'"
                      ></div>
                    }
                  </div>

                  <div class="pb-3 flex-1">
                    <p
                      class="text-[15px] font-semibold"
                      [class]="step.completed ? 'text-[#111113]' : 'text-[#919198]'"
                    >
                      {{ step.label }}
                    </p>
                    <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                      {{ step.timestamp ?? 'Awaiting update' }}
                    </p>
                  </div>
                </div>
              }
            </div>
          </section>

          @if (hasMoreSteps()) {
            <button
              type="button"
              (click)="advanceStep()"
              class="w-full h-[48px] rounded-[14px] bg-[#FEF6D8] hover:bg-[#FDE68A]/60 text-[#8A5E00] text-[14px] font-semibold transition-colors"
            >
              Update to next job milestone
            </button>
          } @else if (bk.status === 'awaiting_confirmation') {
            <a
              [routerLink]="['/bookings', bk.id, 'complete']"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center"
            >
              Review & confirm completion
            </a>
          }
        </main>

        @if (showCallModal() && provider(); as prov) {
          <app-provider-call-modal
            [provider]="prov"
            [serviceName]="bk.serviceName"
            [bookingRef]="bk.reference"
            (closed)="showCallModal.set(false)"
          />
        }
      }
    </div>
  `,
})
export class JobProgressPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly showCallModal = signal(false);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly hasMoreSteps = computed(() => {
    const bk = this.booking();
    return bk ? bk.progressSteps.some((s) => !s.completed) : false;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.bookingId.set(p.get('bookingId') ?? '');
    });
  }

  advanceStep(): void {
    this.store.advanceBookingProgress(this.bookingId());
    const updated = this.booking();
    if (updated?.status === 'awaiting_confirmation') {
      this.router.navigate(['/bookings', updated.id, 'complete']);
    }
  }
}
