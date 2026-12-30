import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {formatApiErrorMessage} from '../../core/customer-api.service';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-job-progress-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-20">
      <app-vokko-header
        title="Service progress"
        [subtitle]="booking()?.reference ?? ''"
        [backRoute]="'/bookings/' + bookingId()"
      />

      @if (booking(); as bk) {
        <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
          <!-- Status & Refresh Card -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#5E5E64]">
                  {{ provider()?.name ?? 'Provider' }}
                </p>
                <h2 class="text-[19px] font-bold text-[#111113] mt-0.5">
                  {{ bk.serviceName }}
                </h2>
                <p class="text-[12px] text-[#5E5E64] mt-1 tabular-nums">
                  {{ bk.scheduledDate }} · {{ bk.scheduledSlot }}
                </p>
              </div>
              <span
                class="px-3 py-1 rounded-[10px] text-[12px] font-bold capitalize shrink-0"
                [class]="
                  bk.status === 'completed'
                    ? 'bg-[#EAF7EE] text-[#16834A]'
                    : bk.status === 'cancelled'
                      ? 'bg-[#FDECEC] text-[#D64545]'
                      : 'bg-[#FEF6D8] text-[#8A5E00]'
                "
              >
                {{ (bk.backendStatus || bk.status).replaceAll('_', ' ') }}
              </span>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6E6DF]">
              <p class="text-[12px] text-[#5E5E64]">
                Progress updates automatically from your provider and logistics dispatch.
              </p>
              <button
                type="button"
                [disabled]="refreshing()"
                (click)="refreshStatus()"
                class="min-h-[38px] px-3.5 rounded-[10px] bg-[#FAFAF7] border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-bold text-[#111113] inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <mat-icon
                  class="!text-[16px] !w-4 !h-4"
                  [class]="refreshing() ? 'animate-spin' : ''"
                >
                  refresh
                </mat-icon>
                <span>{{ refreshing() ? 'Refreshing...' : 'Refresh status' }}</span>
              </button>
            </div>

            @if (refreshError()) {
              <p role="alert" class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-2.5">
                {{ refreshError() }}
              </p>
            }
          </section>

          <!-- Authoritative Service Milestones -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4">
            <h3 class="text-[16px] font-semibold text-[#111113]">Service milestones</h3>

            <div class="space-y-4">
              @for (step of bk.progressSteps; track step.key; let isLast = $last) {
                <div class="flex items-start gap-3.5">
                  <div class="flex flex-col items-center">
                    <span
                      class="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                      [class]="
                        step.completed
                          ? 'bg-[#F5B800] text-black'
                          : 'bg-[#FAFAF7] border border-[#DDDCD4] text-[#919198]'
                      "
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">
                        {{ step.completed ? 'check' : 'schedule' }}
                      </mat-icon>
                    </span>
                    @if (!isLast) {
                      <span
                        class="w-0.5 h-7 mt-1"
                        [class]="step.completed ? 'bg-[#F5B800]' : 'bg-[#E6E6DF]'"
                      ></span>
                    }
                  </div>
                  <div class="flex-1 flex items-start justify-between gap-3 pb-1">
                    <div>
                      <p
                        class="text-[14px]"
                        [class]="step.completed ? 'font-semibold text-[#111113]' : 'text-[#5E5E64]'"
                      >
                        {{ step.label }}
                      </p>
                    </div>
                    <span class="text-[12px] text-[#5E5E64] tabular-nums shrink-0">
                      {{ step.timestamp ?? (step.completed ? 'Completed' : 'Pending') }}
                    </span>
                  </div>
                </div>
              }
            </div>
          </section>

          <!-- Backend Status History Log (when provided by API) -->
          @if (historyEntries().length > 0) {
            <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
              <h3 class="text-[15px] font-semibold text-[#111113]">Activity log</h3>
              <div class="space-y-2.5">
                @for (item of historyEntries(); track $index) {
                  <div class="flex items-start justify-between gap-3 text-[13px] pt-2 first:pt-0 border-t first:border-t-0 border-[#E6E6DF]">
                    <div>
                      <p class="font-medium text-[#111113] capitalize">{{ item.label }}</p>
                      @if (item.note) {
                        <p class="text-[12px] text-[#5E5E64]">{{ item.note }}</p>
                      }
                    </div>
                    @if (item.timeLabel) {
                      <span class="text-[11px] text-[#5E5E64] tabular-nums shrink-0">
                        {{ item.timeLabel }}
                      </span>
                    }
                  </div>
                }
              </div>
            </section>
          }

          <!-- Next Customer Actions (strictly read/confirm actions) -->
          <div class="space-y-2.5">
            @if (bk.pickupDeliveryIncluded && bk.status !== 'cancelled') {
              <a
                [routerLink]="['/bookings', bk.id, 'track']"
                class="w-full h-[50px] rounded-[14px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">two_wheeler</mat-icon>
                <span>Track pickup &amp; return delivery</span>
              </a>
            }

            @if (canConfirmDelivery()) {
              <a
                [routerLink]="['/bookings', bk.id, 'complete']"
                class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">task_alt</mat-icon>
                <span>Confirm delivery &amp; complete</span>
              </a>
            } @else if (bk.status === 'completed') {
              <a
                [routerLink]="['/bookings', bk.id, 'complete']"
                class="w-full h-[50px] rounded-[14px] bg-white border border-[#E6E6DF] text-[#111113] text-[14px] font-semibold flex items-center justify-center gap-2"
              >
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">receipt_long</mat-icon>
                <span>View completed summary</span>
              </a>
              @if (!bk.reviewed && !store.getReviewForBooking(bk)) {
                <a
                  [routerLink]="['/bookings', bk.id, 'review']"
                  class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold flex items-center justify-center gap-2"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">star</mat-icon>
                  <span>Rate your experience</span>
                </a>
              }
            }
          </div>
        </main>
      } @else {
        <main class="max-w-xl mx-auto px-5 py-10 text-center space-y-3">
          <p class="text-[15px] font-semibold text-[#111113]">Booking not found</p>
          <a
            routerLink="/bookings"
            class="inline-flex h-[44px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold items-center"
          >
            Back to bookings
          </a>
        </main>
      }
    </div>
  `,
})
export class JobProgressPage implements OnInit, OnDestroy {
  readonly store = inject(VokkoStore);
  private readonly logistics = inject(LogisticsTrackingService);
  private readonly route = inject(ActivatedRoute);
  private routeSub: Subscription | null = null;

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly refreshing = signal(false);
  readonly refreshError = signal<string | null>(null);

  readonly canConfirmDelivery = computed(() => {
    const bk = this.booking();
    if (!bk || bk.status === 'cancelled' || bk.status === 'completed') return false;
    const raw = (bk.backendStatus ?? '').toLowerCase();
    return (
      bk.status === 'awaiting_confirmation' ||
      raw === 'service_completed' ||
      raw === 'ready_for_return' ||
      raw === 'return_in_progress' ||
      raw === 'return_dispatched' ||
      raw === 'awaiting_delivery_confirmation' ||
      raw === 'awaiting_customer_confirmation'
    );
  });

  readonly historyEntries = computed(() => {
    const rows = this.booking()?.backendHistory ?? [];
    return rows.map((row) => {
      const label = String(
        row['label'] ??
          row['title'] ??
          row['to_status'] ??
          row['status'] ??
          row['event'] ??
          'Status update',
      ).replaceAll('_', ' ');
      const note =
        typeof row['note'] === 'string'
          ? row['note']
          : typeof row['reason'] === 'string'
            ? row['reason']
            : typeof row['description'] === 'string'
              ? row['description']
              : undefined;
      const rawTime = row['created_at'] ?? row['timestamp'] ?? row['updated_at'];
      let timeLabel: string | undefined;
      if (typeof rawTime === 'string' && rawTime.trim()) {
        const ms = Date.parse(rawTime);
        timeLabel = Number.isFinite(ms)
          ? new Date(ms).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : rawTime;
      }
      return {label, note, timeLabel};
    });
  });

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const nextId = params.get('bookingId') ?? '';
      if (nextId && nextId !== this.bookingId()) {
        this.bookingId.set(nextId);
        void this.refreshStatus();
      }
    });
    void this.refreshStatus();
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.routeSub = null;
  }

  async refreshStatus(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || !this.store.customerApi.hasLiveSession()) return;
    this.refreshing.set(true);
    this.refreshError.set(null);
    try {
      await Promise.all([
        this.store.refreshBookingFromBackend(id),
        this.logistics.syncFromBackend(id),
      ]);
    } catch (err: unknown) {
      this.refreshError.set(formatApiErrorMessage(err, 'Unable to refresh booking progress.'));
    } finally {
      this.refreshing.set(false);
    }
  }
}
