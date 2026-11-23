import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {
  CustomerLogisticsState,
  LogisticsDispatchEventType,
  LogisticsDispatchLeg,
} from '../core/logistics.models';

interface MilestoneRow {
  key: string;
  label: string;
  completed: boolean;
  current: boolean;
  timestamp?: string;
}

@Component({
  selector: 'app-logistics-leg-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    @if (leg(); as currentLeg) {
      <div class="space-y-4">
        <!-- Prominent Status & ETA Hero Card -->
        <div
          class="rounded-[16px] p-4 border transition-colors"
          [class]="statusCardClass(currentLeg.state)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <div
                class="w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0"
                [class]="statusIconBoxClass(currentLeg.state)"
              >
                <mat-icon
                  class="!text-[22px] !w-[22px] !h-[22px]"
                  [class]="isPendingFinder(currentLeg.state) ? 'animate-pulse' : ''"
                >
                  {{ statusIconName(currentLeg.state) }}
                </mat-icon>
              </div>
              <div class="min-w-0">
                <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#75827C]">
                  {{ currentLeg.legSubtitle }}
                  @if (currentLeg.dispatchId) {
                    <span class="tabular-nums"> · {{ currentLeg.dispatchId }}</span>
                  }
                </p>
                <h4 class="text-[18px] font-bold text-[#17211D] mt-0.5 leading-snug">
                  {{ stateLabel(currentLeg.state) }}
                </h4>
                <p class="text-[12px] text-[#75827C] mt-0.5">
                  {{ statusSubtitle(currentLeg) }}
                </p>
              </div>
            </div>

            @if (currentLeg.etaLabel) {
              <div class="shrink-0 text-right bg-white border border-[#DCE8E2] rounded-[12px] px-3 py-1.5">
                <p class="text-[10px] font-semibold uppercase tracking-[0.05em] text-[#75827C]">
                  ETA
                </p>
                <p class="text-[14px] font-bold text-[#087F5B] tabular-nums whitespace-nowrap">
                  {{ currentLeg.etaLabel }}
                </p>
              </div>
            }
          </div>

          @if (currentLeg.isSimulated) {
            <p class="mt-3 pt-2.5 border-t border-black/5 text-[11px] font-medium text-[#75827C] flex items-center gap-1.5">
              <mat-icon class="!text-[14px] !w-3.5 !h-3.5 text-[#087F5B]">science</mat-icon>
              <span>Simulated dispatch status (frontend phase · backend API mapped)</span>
            </p>
          }
        </div>

        <!-- Honest Pending Assignment State -->
        @if (isPendingFinder(currentLeg.state)) {
          <div class="rounded-[14px] bg-[#E6F4EF]/70 border border-[#B7E4D4] p-4 flex items-start gap-3">
            <div class="w-8 h-8 rounded-full bg-white text-[#087F5B] flex items-center justify-center shrink-0 mt-0.5">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] animate-spin">sync</mat-icon>
            </div>
            <div>
              <p class="text-[14px] font-semibold text-[#17211D]">Finding a rider</p>
              <p class="text-[12px] text-[#5B6862] mt-0.5 leading-relaxed">
                Dispatch request sent with verified pickup and delivery contacts. Rider name, vehicle, and ETA will appear here only after the logistics provider confirms assignment.
              </p>
            </div>
          </div>
        }

        <!-- Honest Failure State -->
        @if (currentLeg.state === 'dispatch_failed') {
          <div class="rounded-[14px] bg-[#FDECEC] border border-[#F5C2C2] p-4 space-y-3">
            <div class="flex items-start gap-2.5">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#D64545] shrink-0 mt-0.5">error_outline</mat-icon>
              <div>
                <p class="text-[14px] font-bold text-[#17211D]">Dispatch could not be completed</p>
                <p class="text-[13px] text-[#5B6862] mt-0.5">
                  {{ currentLeg.failureReason || 'No rider confirmed within the dispatch window.' }}
                </p>
              </div>
            </div>
            @if (canRequestDispatch()) {
              <button
                type="button"
                [disabled]="busy()"
                (click)="requestDispatch.emit()"
                class="w-full h-[46px] rounded-[12px] bg-[#D64545] hover:bg-[#B83232] disabled:opacity-60 text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">refresh</mat-icon>
                <span>Retry dispatch request</span>
              </button>
            }
          </div>
        }

        <!-- Honest Cancelled State -->
        @if (currentLeg.state === 'dispatch_cancelled') {
          <div class="rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] p-4 space-y-3">
            <div class="flex items-start gap-2.5">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#75827C] shrink-0 mt-0.5">cancel</mat-icon>
              <div>
                <p class="text-[14px] font-semibold text-[#17211D]">Dispatch cancelled</p>
                <p class="text-[12px] text-[#75827C] mt-0.5">
                  {{ currentLeg.cancellationReason || 'This dispatch was cancelled before handover.' }}
                </p>
              </div>
            </div>
            @if (canRequestDispatch()) {
              <button
                type="button"
                [disabled]="busy()"
                (click)="requestDispatch.emit()"
                class="w-full h-[46px] rounded-[12px] bg-[#087F5B] hover:bg-[#066447] disabled:opacity-60 text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">local_shipping</mat-icon>
                <span>Request new dispatch</span>
              </button>
            }
          </div>
        }

        <!-- Confirmed Rider Information Card (ONLY when rider assignment is confirmed) -->
        @if (currentLeg.rider; as rider) {
          <div class="rounded-[16px] bg-white border border-[#DCE8E2] p-4 space-y-3">
            <div class="flex items-center justify-between gap-3">
              <p class="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#087F5B]">
                Confirmed rider
              </p>
              @if (rider.vehicleRegistration) {
                <span class="text-[12px] font-semibold text-[#17211D] bg-[#F8FAF9] border border-[#E8EEEB] rounded-[8px] px-2.5 py-1 tabular-nums">
                  {{ rider.vehicleRegistration }}
                </span>
              }
            </div>

            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                @if (rider.photoUrl) {
                  <img
                    [src]="rider.photoUrl"
                    [alt]="rider.name"
                    referrerpolicy="no-referrer"
                    class="w-12 h-12 rounded-full object-cover border border-[#E8EEEB] shrink-0"
                  />
                } @else {
                  <div class="w-12 h-12 rounded-full bg-[#E6F4EF] border border-[#B7E4D4] text-[#087F5B] font-bold text-[15px] flex items-center justify-center shrink-0">
                    {{ riderInitials(rider.name) }}
                  </div>
                }
                <div class="min-w-0">
                  <p class="text-[16px] font-bold text-[#17211D] truncate">{{ rider.name }}</p>
                  <p class="text-[13px] text-[#75827C] flex items-center gap-1.5">
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#087F5B]">two_wheeler</mat-icon>
                    <span>{{ rider.vehicleType }}</span>
                  </p>
                </div>
              </div>

              @if (rider.contactSupported && rider.contactAuthorized && rider.contactPhone) {
                <button
                  type="button"
                  (click)="showRiderContact.set(!showRiderContact())"
                  class="min-h-[44px] px-3.5 rounded-[12px] bg-[#E6F4EF] hover:bg-[#B7E4D4]/70 text-[#087F5B] text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
                  <span>Contact rider</span>
                </button>
              }
            </div>

            @if (showRiderContact() && rider.contactSupported && rider.contactAuthorized && rider.contactPhone) {
              <div class="rounded-[12px] bg-[#F8FAF9] border border-[#E8EEEB] p-3 flex items-center justify-between gap-3">
                <div>
                  <p class="text-[11px] font-semibold text-[#75827C]">Authorized rider line</p>
                  <p class="text-[14px] font-bold text-[#17211D] tabular-nums">{{ rider.contactPhone }}</p>
                </div>
                <a
                  [href]="'tel:' + rider.contactPhone"
                  class="min-h-[40px] px-3.5 rounded-[10px] bg-[#087F5B] text-white text-[13px] font-semibold inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">phone_in_talk</mat-icon>
                  <span>Call</span>
                </a>
              </div>
            } @else if (!rider.contactAuthorized) {
              <p class="text-[11px] text-[#75827C]">
                Direct rider calling is disabled by the logistics partner for this dispatch.
              </p>
            }
          </div>
        }

        <!-- Live Tracking Corridor Area (ONLY rendered when liveLocationSupported is explicitly true) -->
        @if (currentLeg.liveLocationSupported && currentLeg.trackingArea?.supported && currentLeg.trackingArea; as area) {
          <div class="rounded-[16px] bg-white border border-[#B7E4D4] p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-[#087F5B]">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">my_location</mat-icon>
                <span class="text-[13px] font-bold">Live route corridor</span>
              </div>
              <span class="text-[11px] font-semibold text-[#75827C] tabular-nums">
                Updated {{ area.updatedAt || currentLeg.updatedAt }}
              </span>
            </div>

            <!-- Vector corridor progress display (no fake GPS coordinates) -->
            <div class="rounded-[12px] bg-[#E6F4EF]/65 border border-[#B7E4D4]/80 p-3.5 space-y-2.5">
              <div class="flex items-center justify-between text-[12px] font-semibold text-[#17211D]">
                <span class="truncate max-w-[42%]">{{ currentLeg.pickupContact.area }}</span>
                <span class="text-[#087F5B] text-[11px]">{{ area.corridorLabel }}</span>
                <span class="truncate max-w-[42%] text-right">{{ currentLeg.deliveryContact.area }}</span>
              </div>
              <div class="relative h-2.5 bg-white rounded-full border border-[#DCE8E2] overflow-hidden">
                <div
                  class="h-full bg-[#087F5B] rounded-full transition-all duration-300"
                  [style.width.%]="area.progressPercent ?? 45"
                ></div>
              </div>
              @if (area.statusSummary) {
                <p class="text-[12px] text-[#17211D] font-medium">
                  {{ area.statusSummary }}
                </p>
              }
            </div>
          </div>
        }

        <!-- Pickup & Delivery Contact Endpoints (Both ends clearly shown) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] p-3.5 space-y-1.5">
            <div class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#087F5B]">
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">trip_origin</mat-icon>
              <span>{{ currentLeg.pickupContact.roleLabel }}</span>
            </div>
            <p class="text-[14px] font-bold text-[#17211D]">{{ currentLeg.pickupContact.name }}</p>
            <p class="text-[12px] text-[#5B6862]">
              {{ currentLeg.pickupContact.addressLine }}, {{ currentLeg.pickupContact.area }}, {{ currentLeg.pickupContact.city }}
            </p>
            @if (currentLeg.pickupContact.phoneAuthorized && currentLeg.pickupContact.phone) {
              <p class="text-[12px] font-medium text-[#17211D] tabular-nums">
                {{ currentLeg.pickupContact.phone }}
              </p>
            }
            @if (currentLeg.pickupContact.instructions) {
              <p class="text-[11px] text-[#75827C] pt-1 border-t border-[#E8EEEB]">
                Note: {{ currentLeg.pickupContact.instructions }}
              </p>
            }
          </div>

          <div class="rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] p-3.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#087F5B]">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">place</mat-icon>
                <span>{{ currentLeg.deliveryContact.roleLabel }}</span>
              </div>
              @if (currentLeg.deliveryContact.isAlternateRecipient) {
                <span class="text-[10px] font-bold text-[#C78316] bg-[#FFF5DF] px-2 py-0.5 rounded-[6px]">
                  Alternate
                </span>
              }
            </div>
            <p class="text-[14px] font-bold text-[#17211D]">{{ currentLeg.deliveryContact.name }}</p>
            <p class="text-[12px] text-[#5B6862]">
              {{ currentLeg.deliveryContact.addressLine }}, {{ currentLeg.deliveryContact.area }}, {{ currentLeg.deliveryContact.city }}
            </p>
            @if (currentLeg.deliveryContact.phoneAuthorized && currentLeg.deliveryContact.phone) {
              <p class="text-[12px] font-medium text-[#17211D] tabular-nums">
                {{ currentLeg.deliveryContact.phone }}
              </p>
            }
            @if (currentLeg.deliveryContact.instructions) {
              <p class="text-[11px] text-[#75827C] pt-1 border-t border-[#E8EEEB]">
                Note: {{ currentLeg.deliveryContact.instructions }}
              </p>
            }
          </div>
        </div>

        <!-- Primary Dispatch Request CTA when scheduled and no active dispatch exists -->
        @if (currentLeg.state === 'pickup_scheduled') {
          <button
            type="button"
            [disabled]="!canRequestDispatch() || busy()"
            (click)="requestDispatch.emit()"
            class="w-full h-[50px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] disabled:bg-[#DCE8E2] disabled:text-[#75827C] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">local_shipping</mat-icon>
            <span>
              {{ currentLeg.legType === 'provider_to_customer' ? 'Request return delivery dispatch' : 'Request pickup dispatch' }}
            </span>
          </button>
          @if (!canRequestDispatch() && blockedReason()) {
            <p class="text-[12px] text-[#75827C] text-center">{{ blockedReason() }}</p>
          }
        }

        <!-- Delivery Progress Timeline -->
        <div class="rounded-[16px] bg-white border border-[#E8EEEB] p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h5 class="text-[14px] font-bold text-[#17211D]">Delivery progress timeline</h5>
            <span class="text-[12px] text-[#75827C] tabular-nums">
              {{ currentLeg.scheduledWindowLabel }}
            </span>
          </div>

          <div class="space-y-2.5">
            @for (row of milestoneRows(); track row.key) {
              <div class="flex items-center justify-between gap-3 text-[13px]">
                <div class="flex items-center gap-2.5 min-w-0">
                  <mat-icon
                    class="!text-[18px] !w-[18px] !h-[18px] shrink-0"
                    [class]="
                      row.completed
                        ? 'text-[#087F5B]'
                        : row.current
                          ? 'text-[#C78316]'
                          : 'text-[#DCE8E2]'
                    "
                  >
                    {{
                      row.completed
                        ? 'check_circle'
                        : row.current
                          ? 'radio_button_checked'
                          : 'radio_button_unchecked'
                    }}
                  </mat-icon>
                  <span
                    class="truncate"
                    [class]="
                      row.completed || row.current
                        ? 'font-semibold text-[#17211D]'
                        : 'text-[#A0AAA5]'
                    "
                  >
                    {{ row.label }}
                  </span>
                </div>
                <span class="text-[12px] text-[#75827C] tabular-nums shrink-0">
                  {{ row.timestamp || (row.current ? 'In progress' : 'Pending') }}
                </span>
              </div>
            }
          </div>

          @if (currentLeg.timeline.length > 0) {
            <div class="pt-3 border-t border-[#E8EEEB] space-y-2">
              <p class="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#75827C]">
                Dispatch event log
              </p>
              <div class="space-y-2">
                @for (evt of reversedTimeline(); track evt.id) {
                  <div class="flex items-start justify-between gap-3 text-[12px]">
                    <div class="min-w-0">
                      <p
                        class="font-semibold"
                        [class]="evt.isError ? 'text-[#D64545]' : 'text-[#17211D]'"
                      >
                        {{ evt.label }}
                      </p>
                      <p class="text-[#75827C]">{{ evt.detail }}</p>
                    </div>
                    <span class="text-[11px] text-[#75827C] tabular-nums shrink-0">
                      {{ evt.timestamp }}
                    </span>
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- Simulated Dispatch Event Controls (Frontend Preview Phase) -->
        @if (isActiveDispatch()) {
          <div class="rounded-[14px] bg-[#F8FAF9] border border-dashed border-[#B7E4D4] p-3.5 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[12px] font-bold text-[#087F5B]">
                Simulate backend dispatch event
              </p>
              <button
                type="button"
                (click)="toggleLiveMapSim()"
                class="text-[11px] font-semibold px-2.5 py-1 rounded-[8px] border transition-colors"
                [class]="
                  preferLiveMap()
                    ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                    : 'bg-white border-[#E8EEEB] text-[#75827C]'
                "
              >
                Live map: {{ preferLiveMap() ? 'Supported' : 'Unavailable' }}
              </button>
            </div>

            <div class="flex flex-wrap gap-2">
              @if (nextSuggestedEvent(); as nextEvt) {
                <button
                  type="button"
                  [disabled]="busy()"
                  (click)="emitSimulated(nextEvt)"
                  class="min-h-[40px] px-3.5 rounded-[10px] bg-[#087F5B] hover:bg-[#066447] text-white text-[12px] font-semibold inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4">play_arrow</mat-icon>
                  <span>{{ nextEventLabel(nextEvt) }}</span>
                </button>
              }
              <button
                type="button"
                [disabled]="busy()"
                (click)="emitSimulated('rider_reassigned')"
                class="min-h-[40px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] hover:border-[#087F5B] text-[#17211D] text-[12px] font-semibold"
              >
                Reassign rider
              </button>
              <button
                type="button"
                [disabled]="busy()"
                (click)="emitSimulated('dispatch_failed')"
                class="min-h-[40px] px-3 rounded-[10px] bg-white border border-[#FDECEC] hover:border-[#D64545] text-[#D64545] text-[12px] font-semibold"
              >
                Simulate failure
              </button>
              <button
                type="button"
                [disabled]="busy()"
                (click)="emitSimulated('dispatch_cancelled')"
                class="min-h-[40px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
              >
                Cancel dispatch
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class LogisticsLegCard {
  readonly leg = input.required<LogisticsDispatchLeg>();
  readonly canRequestDispatch = input<boolean>(true);
  readonly blockedReason = input<string | undefined>(undefined);
  readonly busy = input<boolean>(false);
  readonly nextSuggestedEvent = input<LogisticsDispatchEventType | null>(null);

  readonly requestDispatch = output<void>();
  readonly simulateEvent = output<{
    event: LogisticsDispatchEventType;
    liveLocationSupported: boolean;
  }>();

  readonly showRiderContact = signal(false);
  readonly preferLiveMap = signal(true);

  readonly isActiveDispatch = computed(() => {
    const l = this.leg();
    return (
      Boolean(l.dispatchId) &&
      l.state !== 'pickup_scheduled' &&
      l.state !== 'items_delivered_to_provider' &&
      l.state !== 'items_delivered_to_recipient' &&
      l.state !== 'dispatch_failed' &&
      l.state !== 'dispatch_cancelled'
    );
  });

  readonly reversedTimeline = computed(() => [...this.leg().timeline].reverse());

  readonly milestoneRows = computed<MilestoneRow[]>(() => {
    const l = this.leg();
    const isReturn = l.legType === 'provider_to_customer';
    const order: CustomerLogisticsState[] = [
      'pickup_scheduled',
      'finding_rider',
      'rider_assigned',
      'rider_on_the_way',
      'rider_arrived',
      'items_collected',
      'items_in_transit',
      isReturn ? 'items_delivered_to_recipient' : 'items_delivered_to_provider',
    ];

    const normalizedState: CustomerLogisticsState =
      l.state === 'dispatch_requested'
        ? 'finding_rider'
        : l.state === 'rider_arriving'
          ? 'rider_on_the_way'
          : l.state;

    const activeIdx = order.indexOf(normalizedState);
    const byState = new Map<CustomerLogisticsState, string>();
    for (const entry of l.timeline) {
      byState.set(entry.state, entry.timestamp);
    }

    return order.map((key, idx) => {
      const completed =
        activeIdx >= 0 &&
        (idx < activeIdx ||
          (idx === order.length - 1 && idx === activeIdx) ||
          (key === 'pickup_scheduled' && Boolean(l.dispatchId)));
      const current = activeIdx >= 0 && idx === activeIdx && idx < order.length - 1;
      return {
        key,
        label: this.stateLabel(key),
        completed,
        current,
        timestamp: byState.get(key),
      };
    });
  });

  toggleLiveMapSim(): void {
    this.preferLiveMap.update((v) => !v);
  }

  emitSimulated(event: LogisticsDispatchEventType): void {
    this.simulateEvent.emit({
      event,
      liveLocationSupported: this.preferLiveMap(),
    });
  }

  isPendingFinder(state: CustomerLogisticsState): boolean {
    return state === 'finding_rider' || state === 'dispatch_requested';
  }

  riderInitials(name: string): string {
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  stateLabel(state: CustomerLogisticsState): string {
    switch (state) {
      case 'pickup_scheduled':
        return 'Pickup scheduled';
      case 'dispatch_requested':
        return 'Dispatch requested';
      case 'finding_rider':
        return 'Finding a rider';
      case 'rider_assigned':
        return 'Rider assigned';
      case 'rider_on_the_way':
        return 'Rider on the way';
      case 'rider_arriving':
        return 'Rider arriving';
      case 'rider_arrived':
        return 'Rider arrived';
      case 'items_collected':
        return 'Items collected';
      case 'items_in_transit':
        return 'Items in transit';
      case 'items_delivered_to_provider':
        return 'Items delivered to provider';
      case 'items_delivered_to_recipient':
        return 'Items delivered to recipient';
      case 'dispatch_failed':
        return 'Dispatch failed';
      case 'dispatch_cancelled':
        return 'Dispatch cancelled';
    }
  }

  statusSubtitle(leg: LogisticsDispatchLeg): string {
    switch (leg.state) {
      case 'pickup_scheduled':
        return `Scheduled window: ${leg.scheduledWindowLabel}`;
      case 'dispatch_requested':
      case 'finding_rider':
        return 'Awaiting confirmation from logistics provider';
      case 'rider_assigned':
        return 'Rider confirmed assignment and preparing for pickup';
      case 'rider_on_the_way':
      case 'rider_arriving':
        return `En route to ${leg.pickupContact.area}`;
      case 'rider_arrived':
        return `Waiting at ${leg.pickupContact.addressLine}`;
      case 'items_collected':
        return `Collected from ${leg.pickupContact.name}`;
      case 'items_in_transit':
        return `Heading to ${leg.deliveryContact.name} (${leg.deliveryContact.area})`;
      case 'items_delivered_to_provider':
        return `Handed over to ${leg.deliveryContact.name}`;
      case 'items_delivered_to_recipient':
        return `Delivered safely to ${leg.deliveryContact.name}`;
      case 'dispatch_failed':
        return 'Dispatch assignment failed';
      case 'dispatch_cancelled':
        return 'Dispatch cancelled';
    }
  }

  nextEventLabel(event: LogisticsDispatchEventType): string {
    switch (event) {
      case 'rider_assigned':
        return 'Confirm rider assigned';
      case 'rider_accepted':
        return 'Rider accepted';
      case 'rider_heading_to_pickup':
        return 'Rider on the way';
      case 'rider_arrived':
        return 'Rider arrived';
      case 'pickup_confirmed':
        return 'Items collected';
      case 'in_transit':
        return 'Items in transit';
      case 'delivered':
        return 'Mark delivered';
      default:
        return 'Advance dispatch';
    }
  }

  statusIconName(state: CustomerLogisticsState): string {
    switch (state) {
      case 'pickup_scheduled':
        return 'schedule';
      case 'dispatch_requested':
      case 'finding_rider':
        return 'person_search';
      case 'rider_assigned':
        return 'verified_user';
      case 'rider_on_the_way':
      case 'rider_arriving':
        return 'two_wheeler';
      case 'rider_arrived':
        return 'location_on';
      case 'items_collected':
        return 'inventory_2';
      case 'items_in_transit':
        return 'local_shipping';
      case 'items_delivered_to_provider':
      case 'items_delivered_to_recipient':
        return 'check_circle';
      case 'dispatch_failed':
        return 'error_outline';
      case 'dispatch_cancelled':
        return 'cancel';
    }
  }

  statusCardClass(state: CustomerLogisticsState): string {
    if (state === 'dispatch_failed') return 'bg-[#FDECEC]/60 border-[#F5C2C2]';
    if (state === 'dispatch_cancelled') return 'bg-[#F8FAF9] border-[#E8EEEB]';
    if (state === 'items_delivered_to_provider' || state === 'items_delivered_to_recipient') {
      return 'bg-[#E9F7EF] border-[#B7E4D4]';
    }
    if (state === 'finding_rider' || state === 'dispatch_requested') {
      return 'bg-[#FFF5DF]/55 border-[#EED9A5]';
    }
    return 'bg-[#E6F4EF]/65 border-[#B7E4D4]';
  }

  statusIconBoxClass(state: CustomerLogisticsState): string {
    if (state === 'dispatch_failed') return 'bg-white text-[#D64545]';
    if (state === 'dispatch_cancelled') return 'bg-white text-[#75827C]';
    if (state === 'finding_rider' || state === 'dispatch_requested') {
      return 'bg-white text-[#C78316]';
    }
    return 'bg-white text-[#087F5B]';
  }
}
