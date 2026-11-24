import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {
  CustomerLogisticsState,
  LogisticsDispatchEventType,
  LogisticsDispatchLeg,
  SupportOverrideRequest,
} from '../core/logistics.models';

@Component({
  selector: 'app-logistics-leg-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    @if (leg(); as currentLeg) {
      <div class="space-y-4">
        <!-- Simple Customer Status + Rider Card -->
        <div
          class="rounded-[18px] p-5 border transition-colors space-y-3"
          [class]="statusCardClass(currentLeg.state)"
        >
          <div class="flex items-start gap-3.5">
            <div
              class="w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0"
              [class]="statusIconBoxClass(currentLeg.state)"
            >
              <mat-icon
                class="!text-[22px] !w-[22px] !h-[22px]"
                [class]="isPendingFinder(currentLeg.state) ? 'animate-spin' : ''"
              >
                {{ statusIconName(currentLeg.state) }}
              </mat-icon>
            </div>

            <div class="min-w-0 flex-1 space-y-1">
              <h4 class="text-[19px] font-bold text-[#17211D] leading-snug">
                {{ headline(currentLeg) }}
              </h4>

              <!-- Rider Assignment: ONLY rider's name + distance when live location is available -->
              @if (currentLeg.rider; as rider) {
                <p class="text-[15px] font-semibold text-[#17211D]">
                  Rider: {{ rider.name }}
                </p>
                @if (currentLeg.liveLocationSupported && rider.distanceFromPickupKm !== undefined) {
                  <p class="text-[14px] text-[#087F5B] font-medium tabular-nums">
                    {{ rider.distanceFromPickupKm }} km away from your pickup location.
                  </p>
                }
              } @else if (isPendingFinder(currentLeg.state)) {
                <p class="text-[14px] text-[#5B6862]">
                  Waiting for a rider to confirm your pickup.
                </p>
              } @else if (currentLeg.state === 'pickup_scheduled') {
                <p class="text-[14px] text-[#5B6862]">
                  Pickup window: {{ currentLeg.scheduledWindowLabel }}
                </p>
              }
            </div>
          </div>

          <!-- Primary CTA when dispatch has not been requested yet -->
          @if (currentLeg.state === 'pickup_scheduled') {
            <button
              type="button"
              [disabled]="!canRequestDispatch() || busy()"
              (click)="requestDispatch.emit()"
              class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] disabled:bg-[#DCE8E2] disabled:text-[#75827C] text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">local_shipping</mat-icon>
              <span>
                {{
                  currentLeg.legType === 'provider_to_customer'
                    ? 'Request return rider'
                    : 'Request pickup rider'
                }}
              </span>
            </button>
            @if (!canRequestDispatch() && blockedReason()) {
              <p class="text-[12px] text-[#75827C] text-center">{{ blockedReason() }}</p>
            }
          }
        </div>

        <!-- PICKUP VERIFICATION PROMPT -->
        @if (showPickupPrompt(currentLeg)) {
          <div class="rounded-[18px] bg-white border-2 border-[#087F5B] p-5 space-y-4">
            <div class="space-y-1">
              <p class="text-[12px] font-bold uppercase tracking-[0.06em] text-[#087F5B]">
                Pickup confirmation required
              </p>
              <h4 class="text-[20px] font-bold text-[#17211D] leading-snug">
                Has the rider picked up your items?
              </h4>
              <p class="text-[13px] text-[#5B6862]">
                Confirm only after handing over your items to {{ currentLeg.rider?.name }}. The rider cannot proceed with delivery until you confirm.
              </p>
            </div>

            <div class="space-y-2.5">
              <button
                type="button"
                [disabled]="busy()"
                (click)="verifyPickup.emit({confirmed: true})"
                class="w-full min-h-[54px] px-4 rounded-[14px] bg-[#087F5B] hover:bg-[#066447] disabled:opacity-60 text-white text-[15px] font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">check_circle</mat-icon>
                <span>Yes, items picked up.</span>
              </button>

              <button
                type="button"
                [disabled]="busy()"
                (click)="verifyPickup.emit({confirmed: false})"
                class="w-full min-h-[54px] px-4 rounded-[14px] bg-white hover:bg-[#FDECEC] border-[1.5px] border-[#D64545] disabled:opacity-60 text-[#D64545] text-[15px] font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">cancel</mat-icon>
                <span>No, items not picked up.</span>
              </button>
            </div>
          </div>
        }

        <!-- DELIVERY VERIFICATION PROMPT -->
        @if (showDeliveryPrompt(currentLeg)) {
          <div class="rounded-[18px] bg-white border-2 border-[#087F5B] p-5 space-y-4">
            <div class="space-y-1">
              <p class="text-[12px] font-bold uppercase tracking-[0.06em] text-[#087F5B]">
                Delivery confirmation required
              </p>
              <h4 class="text-[20px] font-bold text-[#17211D] leading-snug">
                Have you received your items?
              </h4>
              <p class="text-[13px] text-[#5B6862]">
                Confirming delivery verifies handover to {{ currentLeg.deliveryContact.name }} and authorizes rider payment release.
              </p>
            </div>

            @if (currentLeg.deliveryContact.isAlternateRecipient || currentLeg.legType === 'customer_to_provider') {
              <div class="rounded-[12px] bg-[#F8FAF9] border border-[#E8EEEB] p-3 space-y-2">
                <p class="text-[12px] font-semibold text-[#75827C]">Confirming as</p>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    (click)="confirmAsAlternate.set(false)"
                    class="min-h-[42px] px-3 rounded-[10px] border text-[12px] font-semibold truncate transition-colors"
                    [class]="
                      !confirmAsAlternate()
                        ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                        : 'bg-white border-[#E8EEEB] text-[#17211D]'
                    "
                  >
                    {{ customerName() }}
                  </button>
                  <button
                    type="button"
                    (click)="confirmAsAlternate.set(true)"
                    class="min-h-[42px] px-3 rounded-[10px] border text-[12px] font-semibold truncate transition-colors"
                    [class]="
                      confirmAsAlternate()
                        ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                        : 'bg-white border-[#E8EEEB] text-[#17211D]'
                    "
                  >
                    {{ currentLeg.deliveryContact.name }}
                  </button>
                </div>
              </div>
            }

            <div class="space-y-2.5">
              <button
                type="button"
                [disabled]="busy()"
                (click)="submitDeliveryConfirm(currentLeg, true)"
                class="w-full min-h-[54px] px-4 rounded-[14px] bg-[#087F5B] hover:bg-[#066447] disabled:opacity-60 text-white text-[15px] font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">task_alt</mat-icon>
                <span>Yes, I have received my items.</span>
              </button>

              <button
                type="button"
                [disabled]="busy()"
                (click)="submitDeliveryConfirm(currentLeg, false)"
                class="w-full min-h-[54px] px-4 rounded-[14px] bg-white hover:bg-[#FDECEC] border-[1.5px] border-[#D64545] disabled:opacity-60 text-[#D64545] text-[15px] font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <mat-icon class="!text-[20px] !w-5 !h-5">report_problem</mat-icon>
                <span>No, I have not received my items.</span>
              </button>
            </div>
          </div>
        }

        <!-- Honest Exception / Failure / Cancelled Message -->
        @if (currentLeg.state === 'dispatch_failed') {
          <div class="rounded-[16px] bg-[#FDECEC] border border-[#F5C2C2] p-4 space-y-3">
            <p class="text-[15px] font-bold text-[#17211D]">Could not assign a rider</p>
            <p class="text-[13px] text-[#5B6862]">
              {{ currentLeg.failureReason || 'The logistics partner could not confirm a rider.' }}
            </p>
            @if (canRequestDispatch()) {
              <button
                type="button"
                [disabled]="busy()"
                (click)="requestDispatch.emit()"
                class="w-full h-[48px] rounded-[12px] bg-[#D64545] text-white text-[14px] font-semibold"
              >
                Try requesting a rider again
              </button>
            }
          </div>
        }

        @if (currentLeg.state === 'dispatch_cancelled') {
          <div class="rounded-[16px] bg-[#F8FAF9] border border-[#E8EEEB] p-4 space-y-3">
            <p class="text-[15px] font-bold text-[#17211D]">Dispatch cancelled</p>
            <p class="text-[13px] text-[#5B6862]">
              {{ currentLeg.cancellationReason || 'This dispatch was cancelled.' }}
            </p>
            @if (canRequestDispatch()) {
              <button
                type="button"
                [disabled]="busy()"
                (click)="requestDispatch.emit()"
                class="w-full h-[48px] rounded-[12px] bg-[#087F5B] text-white text-[14px] font-semibold"
              >
                Request a new rider
              </button>
            }
          </div>
        }

        @if (currentLeg.activeException; as ex) {
          <div class="rounded-[16px] bg-[#FFF5DF] border border-[#EED9A5] p-4 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[14px] font-bold text-[#17211D]">Support resolution active</p>
              @if (ex.supportTicketRef) {
                <span class="text-[12px] font-bold text-[#C78316] tabular-nums">
                  {{ ex.supportTicketRef }}
                </span>
              }
            </div>
            <p class="text-[13px] text-[#5B6862]">{{ ex.summary }}</p>
            <p class="text-[12px] font-semibold text-[#17211D]">
              Payout status: {{ payoutLabel(currentLeg.payout.payoutStatus) }}
            </p>
          </div>
        }

        <!-- Verification & Rider Payout Record (shown once pickup or delivery has been verified) -->
        @if (
          currentLeg.pickupVerification.status === 'verified' ||
          currentLeg.pickupVerification.status === 'support_override' ||
          currentLeg.deliveryVerification.status === 'verified' ||
          currentLeg.deliveryVerification.status === 'support_override'
        ) {
          <div class="rounded-[16px] bg-[#F8FAF9] border border-[#E8EEEB] p-4 space-y-2 text-[13px]">
            @if (
              currentLeg.pickupVerification.status === 'verified' ||
              currentLeg.pickupVerification.status === 'support_override'
            ) {
              <div class="flex items-center justify-between gap-2">
                <span class="text-[#5B6862] inline-flex items-center gap-1.5">
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-[#087F5B]">check_circle</mat-icon>
                  <span>
                    Pickup {{
                      currentLeg.pickupVerification.status === 'support_override'
                        ? 'verified (support override)'
                        : 'verified'
                    }}
                  </span>
                </span>
                <span class="font-semibold text-[#17211D] tabular-nums">
                  {{ currentLeg.pickupVerification.confirmedAt }}
                </span>
              </div>
            }

            @if (
              currentLeg.deliveryVerification.status === 'verified' ||
              currentLeg.deliveryVerification.status === 'support_override'
            ) {
              <div class="flex items-center justify-between gap-2">
                <span class="text-[#5B6862] inline-flex items-center gap-1.5">
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-[#087F5B]">verified</mat-icon>
                  <span>
                    Received by {{ currentLeg.deliveryVerification.confirmedByName }}
                  </span>
                </span>
                <span class="font-semibold text-[#17211D] tabular-nums">
                  {{ currentLeg.deliveryVerification.deliveryReference }}
                </span>
              </div>

              <div class="pt-2 border-t border-[#E8EEEB] flex items-center justify-between gap-2">
                <div>
                  <p class="text-[12px] font-semibold text-[#17211D]">
                    Rider fee: ₦{{ currentLeg.payout.agreedRiderFee.toLocaleString('en-NG') }}
                  </p>
                  <p class="text-[12px] text-[#5B6862]">
                    {{ payoutLabel(currentLeg.payout.payoutStatus) }}
                    @if (currentLeg.payout.transactionReference) {
                      <span class="tabular-nums font-semibold text-[#087F5B]">
                        · {{ currentLeg.payout.transactionReference }}
                      </span>
                    }
                  </p>
                </div>

                @if (currentLeg.payout.payoutStatus === 'eligible') {
                  <button
                    type="button"
                    [disabled]="busy()"
                    (click)="releasePayout.emit()"
                    class="min-h-[40px] px-3.5 rounded-[10px] bg-[#087F5B] hover:bg-[#066447] text-white text-[12px] font-semibold shrink-0"
                  >
                    Release payout
                  </button>
                }
              </div>
            }
          </div>
        }

        <!-- Collapsed-by-default Backend & Simulation Controls for testing verification, timeouts, and overrides -->
        @if (currentLeg.dispatchId) {
          <div class="pt-1">
            <button
              type="button"
              (click)="showControls.set(!showControls())"
              class="text-[12px] font-semibold text-[#75827C] hover:text-[#087F5B] inline-flex items-center gap-1"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">
                {{ showControls() ? 'expand_less' : 'tune' }}
              </mat-icon>
              <span>{{ showControls() ? 'Hide dispatch controls' : 'Dispatch & verification controls' }}</span>
            </button>

            @if (showControls()) {
              <div class="mt-2.5 rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] p-3.5 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[12px] font-semibold text-[#17211D]">
                    Logistics API & Payout Gate ({{ currentLeg.dispatchId }})
                  </span>
                  <button
                    type="button"
                    (click)="preferLiveDistance.set(!preferLiveDistance())"
                    class="text-[11px] font-semibold px-2.5 py-1 rounded-[8px] border"
                    [class]="
                      preferLiveDistance()
                        ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                        : 'bg-white border-[#E8EEEB] text-[#75827C]'
                    "
                  >
                    Live distance: {{ preferLiveDistance() ? 'On' : 'Off' }}
                  </button>
                </div>

                @if (isActiveDispatch()) {
                  <div class="flex flex-wrap gap-2">
                    @if (nextSuggestedEvent(); as nextEvt) {
                      <button
                        type="button"
                        [disabled]="busy()"
                        (click)="emitSimulated(nextEvt)"
                        class="min-h-[38px] px-3 rounded-[10px] bg-[#087F5B] text-white text-[12px] font-semibold"
                      >
                        {{ nextEventLabel(nextEvt) }}
                      </button>
                    }
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('in_transit')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#17211D] text-[12px] font-semibold"
                    >
                      Attempt departure
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="releasePayout.emit()"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#17211D] text-[12px] font-semibold"
                    >
                      Attempt payout
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('customer_unavailable')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
                    >
                      Customer unavailable
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('pickup_timeout')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
                    >
                      Pickup timeout
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('recipient_refused')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
                    >
                      Recipient refused
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('recipient_unreachable')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
                    >
                      Recipient unreachable
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('delivery_timeout')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
                    >
                      Delivery timeout
                    </button>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="emitSimulated('dispatch_failed')"
                      class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#F5C2C2] text-[#D64545] text-[12px] font-semibold"
                    >
                      Fail dispatch
                    </button>
                  </div>
                }

                <!-- Authorized Support Override with mandatory audit record -->
                @if (currentLeg.activeException || currentLeg.state === 'awaiting_pickup_confirmation' || currentLeg.state === 'awaiting_delivery_confirmation') {
                  <div class="pt-2.5 border-t border-[#E8EEEB] space-y-2">
                    <p class="text-[11px] font-bold uppercase tracking-[0.05em] text-[#75827C]">
                      Authorized support override (logged to audit record)
                    </p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        aria-label="Support agent name"
                        [value]="overrideAgentName()"
                        (input)="onAgentInput($event)"
                        placeholder="Support agent name"
                        class="h-[40px] px-3 rounded-[10px] bg-white border border-[#E1E9E5] text-[12px]"
                      />
                      <input
                        type="text"
                        aria-label="Support override audit reason"
                        [value]="overrideReason()"
                        (input)="onReasonInput($event)"
                        placeholder="Audit reason (min 8 chars)"
                        class="h-[40px] px-3 rounded-[10px] bg-white border border-[#E1E9E5] text-[12px]"
                      />
                    </div>
                    <div class="flex flex-wrap gap-2">
                      @if (currentLeg.pickupVerification.status !== 'verified' && currentLeg.pickupVerification.status !== 'support_override') {
                        <button
                          type="button"
                          [disabled]="busy()"
                          (click)="emitSupportOverride('pickup_override')"
                          class="min-h-[38px] px-3 rounded-[10px] bg-[#17211D] text-white text-[12px] font-semibold"
                        >
                          Record pickup override
                        </button>
                      }
                      @if (currentLeg.deliveryVerification.status !== 'verified' && currentLeg.deliveryVerification.status !== 'support_override') {
                        <button
                          type="button"
                          [disabled]="busy()"
                          (click)="emitSupportOverride('delivery_override')"
                          class="min-h-[38px] px-3 rounded-[10px] bg-[#17211D] text-white text-[12px] font-semibold"
                        >
                          Record delivery override
                        </button>
                      }
                    </div>
                  </div>
                }

                @if (currentLeg.auditTrail.length > 0) {
                  <div class="pt-2 border-t border-[#E8EEEB] space-y-1">
                    <p class="text-[11px] font-semibold text-[#75827C]">Support audit records</p>
                    @for (aud of currentLeg.auditTrail; track aud.id) {
                      <p class="text-[11px] text-[#17211D]">
                        {{ aud.timestamp }} · {{ aud.supportTicketRef }} · {{ aud.actorName }}: {{ aud.reason }}
                      </p>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class LogisticsLegCard {
  readonly leg = input.required<LogisticsDispatchLeg>();
  readonly customerName = input<string>('Customer');
  readonly canRequestDispatch = input<boolean>(true);
  readonly blockedReason = input<string | undefined>(undefined);
  readonly busy = input<boolean>(false);
  readonly nextSuggestedEvent = input<LogisticsDispatchEventType | null>(null);

  readonly requestDispatch = output<void>();
  readonly simulateEvent = output<{
    event: LogisticsDispatchEventType;
    liveLocationSupported: boolean;
    distanceFromPickupKm?: number;
  }>();
  readonly verifyPickup = output<{confirmed: boolean; disputeReason?: string}>();
  readonly verifyDelivery = output<{
    confirmed: boolean;
    actorName: string;
    actorRole: 'customer' | 'designated_recipient' | 'provider';
    disputeReason?: string;
  }>();
  readonly releasePayout = output<void>();
  readonly supportOverride = output<{
    overrideType: SupportOverrideRequest['overrideType'];
    agentName: string;
    reason: string;
  }>();

  readonly showControls = signal(false);
  readonly preferLiveDistance = signal(true);
  readonly confirmAsAlternate = signal(false);
  readonly overrideAgentName = signal('Ada (Support Ops)');
  readonly overrideReason = signal('Verified photo proof and customer call confirmation');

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

  showPickupPrompt(leg: LogisticsDispatchLeg): boolean {
    return (
      leg.state === 'awaiting_pickup_confirmation' ||
      (leg.pickupVerification.status === 'pending' && Boolean(leg.rider))
    );
  }

  showDeliveryPrompt(leg: LogisticsDispatchLeg): boolean {
    return (
      leg.state === 'awaiting_delivery_confirmation' ||
      leg.deliveryVerification.status === 'pending'
    );
  }

  submitDeliveryConfirm(leg: LogisticsDispatchLeg, confirmed: boolean): void {
    const useAlt = this.confirmAsAlternate();
    const actorName = useAlt ? leg.deliveryContact.name : this.customerName();
    const actorRole = useAlt
      ? leg.legType === 'customer_to_provider'
        ? 'provider'
        : 'designated_recipient'
      : 'customer';
    this.verifyDelivery.emit({
      confirmed,
      actorName,
      actorRole,
    });
  }

  emitSimulated(event: LogisticsDispatchEventType): void {
    this.simulateEvent.emit({
      event,
      liveLocationSupported: this.preferLiveDistance(),
      distanceFromPickupKm: this.preferLiveDistance() ? 2.4 : undefined,
    });
  }

  emitSupportOverride(overrideType: SupportOverrideRequest['overrideType']): void {
    this.supportOverride.emit({
      overrideType,
      agentName: this.overrideAgentName(),
      reason: this.overrideReason(),
    });
  }

  onAgentInput(event: Event): void {
    this.overrideAgentName.set((event.target as HTMLInputElement).value);
  }

  onReasonInput(event: Event): void {
    this.overrideReason.set((event.target as HTMLInputElement).value);
  }

  isPendingFinder(state: CustomerLogisticsState): boolean {
    return state === 'finding_rider' || state === 'dispatch_requested';
  }

  headline(leg: LogisticsDispatchLeg): string {
    switch (leg.state) {
      case 'pickup_scheduled':
        return leg.legType === 'provider_to_customer'
          ? 'Return delivery ready when service finishes'
          : 'Pickup scheduled';
      case 'dispatch_requested':
      case 'finding_rider':
        return 'Finding a rider';
      case 'rider_assigned':
        return 'Rider assigned';
      case 'rider_on_the_way':
        return 'Your rider is on the way';
      case 'rider_arrived':
      case 'awaiting_pickup_confirmation':
        return 'Your rider has arrived';
      case 'items_collected':
        return 'Pickup confirmed';
      case 'items_in_transit':
        return 'Your items are on the way';
      case 'awaiting_delivery_confirmation':
        return 'Rider reached delivery location';
      case 'items_delivered_to_provider':
        return 'Delivered to provider';
      case 'items_delivered_to_recipient':
        return 'Delivered';
      case 'exception_review':
        return 'Paused for support review';
      case 'dispatch_failed':
        return 'Rider assignment failed';
      case 'dispatch_cancelled':
        return 'Dispatch cancelled';
    }
  }

  payoutLabel(status: LogisticsDispatchLeg['payout']['payoutStatus']): string {
    switch (status) {
      case 'not_eligible':
        return 'Locked until delivery verified';
      case 'pending_verification':
        return 'Waiting for delivery confirmation';
      case 'eligible':
        return 'Verified · Ready to release';
      case 'processing':
        return 'Processing with payment provider';
      case 'released':
        return 'Released & confirmed';
      case 'paused_dispute':
        return 'Paused due to dispute';
      case 'escalated_timeout':
        return 'Escalated to support (timeout)';
      case 'failed':
        return 'Payout failed';
    }
  }

  nextEventLabel(event: LogisticsDispatchEventType): string {
    switch (event) {
      case 'rider_assigned':
        return 'Confirm rider assigned';
      case 'rider_heading_to_pickup':
        return 'Rider on the way';
      case 'rider_arrived':
        return 'Rider arrived (Ask pickup)';
      case 'in_transit':
        return 'Start delivery';
      case 'arrived_at_destination':
        return 'Arrived at destination (Ask delivery)';
      default:
        return 'Next step';
    }
  }

  statusIconName(state: CustomerLogisticsState): string {
    switch (state) {
      case 'pickup_scheduled':
        return 'schedule';
      case 'dispatch_requested':
      case 'finding_rider':
        return 'sync';
      case 'rider_assigned':
      case 'rider_on_the_way':
        return 'two_wheeler';
      case 'rider_arrived':
      case 'awaiting_pickup_confirmation':
        return 'where_to_vote';
      case 'items_collected':
      case 'items_in_transit':
        return 'local_shipping';
      case 'awaiting_delivery_confirmation':
        return 'mark_email_read';
      case 'items_delivered_to_provider':
      case 'items_delivered_to_recipient':
        return 'check_circle';
      case 'exception_review':
        return 'support_agent';
      case 'dispatch_failed':
        return 'error_outline';
      case 'dispatch_cancelled':
        return 'cancel';
    }
  }

  statusCardClass(state: CustomerLogisticsState): string {
    if (state === 'dispatch_failed') return 'bg-[#FDECEC]/60 border-[#F5C2C2]';
    if (state === 'dispatch_cancelled') return 'bg-[#F8FAF9] border-[#E8EEEB]';
    if (state === 'exception_review') return 'bg-[#FFF5DF]/70 border-[#EED9A5]';
    if (state === 'items_delivered_to_provider' || state === 'items_delivered_to_recipient') {
      return 'bg-[#E9F7EF] border-[#B7E4D4]';
    }
    return 'bg-[#E6F4EF]/60 border-[#B7E4D4]';
  }

  statusIconBoxClass(state: CustomerLogisticsState): string {
    if (state === 'dispatch_failed') return 'bg-white text-[#D64545]';
    if (state === 'dispatch_cancelled') return 'bg-white text-[#75827C]';
    if (state === 'exception_review' || state === 'finding_rider') return 'bg-white text-[#C78316]';
    return 'bg-white text-[#087F5B]';
  }
}
