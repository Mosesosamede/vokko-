import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {
  LogisticsDispatchEventType,
  LogisticsLegType,
  SupportOverrideRequest,
} from '../core/logistics.models';
import {LogisticsTrackingService} from '../core/logistics-tracking.service';
import {Booking, ProviderBrand} from '../core/models';
import {VokkoStore} from '../core/vokko-store';
import {LogisticsLegCard} from './logistics-leg-card';

@Component({
  selector: 'app-logistics-tracking-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ReactiveFormsModule, LogisticsLegCard],
  template: `
    @if (logisticsRecord(); as record) {
      @if (record.eligible) {
        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-4">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">local_shipping</mat-icon>
              </span>
              <h3 class="text-[16px] font-bold text-[#111113]">Pickup & delivery</h3>
            </div>

            @if (isLoading()) {
              <span class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px] animate-spin">sync</mat-icon>
                <span>Updating</span>
              </span>
            }
          </div>

          @if (sectionError(); as errMsg) {
            <div class="rounded-[12px] bg-[#FDECEC] border border-[#F5C2C2] p-3 flex items-start justify-between gap-2.5">
              <div class="flex items-start gap-2">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#D64545] mt-0.5 shrink-0">warning</mat-icon>
                <p class="text-[13px] font-medium text-[#111113]">{{ errMsg }}</p>
              </div>
              <button
                type="button"
                (click)="clearError()"
                aria-label="Dismiss error"
                class="text-[#5E5E64] hover:text-[#111113]"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
              </button>
            </div>
          }

          @if (!booking().pickupDeliveryIncluded && !record.legs.customer_to_provider) {
            <div class="rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] p-4 space-y-3">
              <p class="text-[14px] font-semibold text-[#111113]">
                Self drop-off & collection selected
              </p>
              @if (booking().paymentStatus !== 'paid' && booking().status !== 'cancelled') {
                <button
                  type="button"
                  (click)="store.toggleBookingPickupDelivery(booking().id)"
                  class="min-h-[44px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-2"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add_circle_outline</mat-icon>
                  <span>Enable rider pickup & return</span>
                </button>
              }
            </div>
          } @else {
            <!-- Simple 2-leg switcher -->
            <div class="grid grid-cols-2 gap-2 bg-[#FAFAF7] p-1 rounded-[14px] border border-[#E6E6DF]">
              <button
                type="button"
                (click)="activeLegTab.set('customer_to_provider')"
                class="min-h-[44px] px-3 py-2 rounded-[11px] text-left transition-all"
                [class]="
                  activeLegTab() === 'customer_to_provider'
                    ? 'bg-white border border-[#E4DFC8] text-[#111113]'
                    : 'text-[#5E5E64]'
                "
              >
                <p class="text-[11px] font-bold uppercase text-[#8A5E00]">Pickup</p>
                <p class="text-[12px] font-semibold truncate">{{ leg1TabLabel() }}</p>
              </button>

              <button
                type="button"
                (click)="activeLegTab.set('provider_to_customer')"
                class="min-h-[44px] px-3 py-2 rounded-[11px] text-left transition-all"
                [class]="
                  activeLegTab() === 'provider_to_customer'
                    ? 'bg-white border border-[#E4DFC8] text-[#111113]'
                    : 'text-[#5E5E64]'
                "
              >
                <p class="text-[11px] font-bold uppercase text-[#8A5E00]">Return</p>
                <p class="text-[12px] font-semibold truncate">{{ leg2TabLabel() }}</p>
              </button>
            </div>

            @if (activeLegTab() === 'customer_to_provider') {
              @if (record.legs.customer_to_provider; as leg1) {
                <app-logistics-leg-card
                  [leg]="leg1"
                  [customerName]="store.profile().fullName"
                  [canRequestDispatch]="leg1Guard().allowed"
                  [blockedReason]="leg1Guard().reason"
                  [busy]="isLoading()"
                  [nextSuggestedEvent]="logistics.getNextLogicalSimulatedEvent(leg1)"
                  (requestDispatch)="requestLegDispatch('customer_to_provider')"
                  (simulateEvent)="onSimulateEvent('customer_to_provider', $event)"
                  (verifyPickup)="onVerifyPickup('customer_to_provider', $event)"
                  (verifyDelivery)="onVerifyDelivery('customer_to_provider', $event)"
                  (releasePayout)="onReleasePayout('customer_to_provider')"
                  (supportOverride)="onSupportOverride('customer_to_provider', $event)"
                />
              }
            }

            @if (activeLegTab() === 'provider_to_customer') {
              <div class="rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] p-3.5 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-[12px] font-bold text-[#111113]">Return recipient</p>
                    <p class="text-[12px] text-[#5E5E64]">
                      @if (booking().deliveryRecipient; as alt) {
                        {{ alt.fullName }} ({{ alt.phone }})
                      } @else {
                        {{ store.profile().fullName }} ({{ store.profile().phone }})
                      }
                    </p>
                  </div>
                  @if (!isLeg2Active()) {
                    <button
                      type="button"
                      (click)="toggleRecipientEditor()"
                      class="min-h-[36px] px-2.5 rounded-[10px] bg-white border border-[#E4DFC8] text-[12px] font-semibold text-[#8A5E00]"
                    >
                      {{ showRecipientForm() ? 'Cancel' : (booking().deliveryRecipient ? 'Change' : 'Someone else?') }}
                    </button>
                  }
                </div>

                @if (showRecipientForm() && !isLeg2Active()) {
                  <form [formGroup]="recipientForm" (ngSubmit)="saveRecipient()" class="space-y-2.5 pt-2 border-t border-[#E6E6DF]">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label for="leg2-recipient-name" class="block text-[11px] font-semibold text-[#5E5E64] mb-1">
                          Recipient full name
                        </label>
                        <input
                          id="leg2-recipient-name"
                          type="text"
                          formControlName="fullName"
                          placeholder="e.g. Chidinma Adeyemi"
                          class="w-full h-[44px] px-3 rounded-[10px] bg-white border border-[#DDDCD4] text-[13px]"
                        />
                      </div>
                      <div>
                        <label for="leg2-recipient-phone" class="block text-[11px] font-semibold text-[#5E5E64] mb-1">
                          Recipient phone number
                        </label>
                        <input
                          id="leg2-recipient-phone"
                          type="tel"
                          formControlName="phone"
                          placeholder="+234 80..."
                          class="w-full h-[44px] px-3 rounded-[10px] bg-white border border-[#DDDCD4] text-[13px]"
                        />
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        [disabled]="recipientForm.invalid"
                        class="min-h-[40px] px-4 rounded-[10px] bg-[#F5B800] disabled:opacity-50 text-black text-[12px] font-semibold"
                      >
                        Save recipient
                      </button>
                      @if (booking().deliveryRecipient) {
                        <button
                          type="button"
                          (click)="clearAlternateRecipient()"
                          class="min-h-[40px] px-3 rounded-[10px] bg-white border border-[#E6E6DF] text-[#5E5E64] text-[12px] font-semibold"
                        >
                          Use my profile instead
                        </button>
                      }
                    </div>
                  </form>
                }
              </div>

              @if (record.legs.provider_to_customer; as leg2) {
                <app-logistics-leg-card
                  [leg]="leg2"
                  [customerName]="store.profile().fullName"
                  [canRequestDispatch]="leg2Guard().allowed"
                  [blockedReason]="leg2Guard().reason"
                  [busy]="isLoading()"
                  [nextSuggestedEvent]="logistics.getNextLogicalSimulatedEvent(leg2)"
                  (requestDispatch)="requestLegDispatch('provider_to_customer')"
                  (simulateEvent)="onSimulateEvent('provider_to_customer', $event)"
                  (verifyPickup)="onVerifyPickup('provider_to_customer', $event)"
                  (verifyDelivery)="onVerifyDelivery('provider_to_customer', $event)"
                  (releasePayout)="onReleasePayout('provider_to_customer')"
                  (supportOverride)="onSupportOverride('provider_to_customer', $event)"
                />
              } @else {
                <div class="rounded-[16px] bg-[#FAFAF7] border border-[#E6E6DF] p-4 space-y-3">
                  <p class="text-[14px] font-semibold text-[#111113]">
                    Return delivery not yet dispatched
                  </p>
                  <button
                    type="button"
                    [disabled]="!leg2Guard().allowed || isLoading()"
                    (click)="requestLegDispatch('provider_to_customer')"
                    class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] disabled:bg-[#E4DFC8] disabled:text-[#5E5E64] text-black text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">local_shipping</mat-icon>
                    <span>Request return rider</span>
                  </button>
                  @if (!leg2Guard().allowed && leg2Guard().reason) {
                    <p class="text-[12px] text-[#5E5E64] text-center">
                      {{ leg2Guard().reason }}
                    </p>
                  }
                </div>
              }
            }
          }
        </section>
      }
    }
  `,
})
export class LogisticsTrackingSection {
  readonly booking = input.required<Booking>();
  readonly provider = input.required<ProviderBrand>();

  readonly store = inject(VokkoStore);
  readonly logistics = inject(LogisticsTrackingService);

  readonly activeLegTab = signal<LogisticsLegType>('customer_to_provider');
  readonly showRecipientForm = signal(false);

  readonly recipientForm = new FormGroup({
    fullName: new FormControl('', [Validators.required]),
    phone: new FormControl('', [Validators.required]),
    relationship: new FormControl(''),
  });

  readonly logisticsRecord = computed(() =>
    this.logistics.getBookingLogistics(this.booking(), this.provider()),
  );

  readonly isLoading = computed(() =>
    Boolean(this.logistics.loadingBookingIds()[this.booking().id]),
  );

  readonly sectionError = computed(() =>
    this.logistics.errorByBooking()[this.booking().id] ?? null,
  );

  readonly leg1Guard = computed(() =>
    this.logistics.canRequestDispatch(
      this.booking(),
      'customer_to_provider',
      this.logisticsRecord().legs.customer_to_provider,
    ),
  );

  readonly leg2Guard = computed(() =>
    this.logistics.canRequestDispatch(
      this.booking(),
      'provider_to_customer',
      this.logisticsRecord().legs.provider_to_customer,
    ),
  );

  readonly isLeg2Active = computed(() =>
    this.logistics.isLegDispatchActive(this.logisticsRecord().legs.provider_to_customer),
  );

  readonly leg1TabLabel = computed(() => {
    const leg1 = this.logisticsRecord().legs.customer_to_provider;
    return leg1 ? this.logistics.getCustomerStateLabel(leg1.state) : 'Not scheduled';
  });

  readonly leg2TabLabel = computed(() => {
    const leg2 = this.logisticsRecord().legs.provider_to_customer;
    if (!leg2) return 'After service';
    return this.logistics.getCustomerStateLabel(leg2.state);
  });

  constructor() {
    effect((onCleanup) => {
      const bkId = this.booking().id;
      void this.logistics.syncFromBackend(bkId);
      const disconnect = this.logistics.connectRealtimeUpdates(bkId);
      onCleanup(() => disconnect());
    });
  }

  requestLegDispatch(legType: LogisticsLegType): void {
    void this.logistics.requestDispatch(this.booking(), this.provider(), legType);
  }

  onSimulateEvent(
    legType: LogisticsLegType,
    evt: {
      event: LogisticsDispatchEventType;
      liveLocationSupported: boolean;
      distanceFromPickupKm?: number;
    },
  ): void {
    void this.logistics.simulateDispatchEvent(this.booking(), legType, evt.event, {
      liveLocationSupported: evt.liveLocationSupported,
      distanceFromPickupKm: evt.distanceFromPickupKm,
    });
  }

  onVerifyPickup(
    legType: LogisticsLegType,
    evt: {confirmed: boolean; disputeReason?: string},
  ): void {
    void this.logistics.verifyPickup(
      this.booking(),
      legType,
      evt.confirmed,
      evt.disputeReason,
    );
  }

  onVerifyDelivery(
    legType: LogisticsLegType,
    evt: {
      confirmed: boolean;
      actorName: string;
      actorRole: 'customer' | 'designated_recipient' | 'provider';
      disputeReason?: string;
    },
  ): void {
    void this.logistics.verifyDelivery(
      this.booking(),
      legType,
      evt.confirmed,
      {name: evt.actorName, role: evt.actorRole},
      evt.disputeReason,
    );
  }

  onReleasePayout(legType: LogisticsLegType): void {
    void this.logistics.releaseRiderPayout(this.booking(), legType);
  }

  onSupportOverride(
    legType: LogisticsLegType,
    evt: {
      overrideType: SupportOverrideRequest['overrideType'];
      agentName: string;
      reason: string;
    },
  ): void {
    void this.logistics.submitSupportOverride(
      this.booking(),
      legType,
      evt.overrideType,
      evt.agentName,
      evt.reason,
    );
  }

  clearError(): void {
    this.logistics.errorByBooking.update((m) => ({...m, [this.booking().id]: null}));
  }

  toggleRecipientEditor(): void {
    const opening = !this.showRecipientForm();
    if (opening) {
      const existing = this.booking().deliveryRecipient;
      this.recipientForm.reset({
        fullName: existing?.fullName ?? '',
        phone: existing?.phone ?? '',
        relationship: existing?.relationship ?? '',
      });
    }
    this.showRecipientForm.set(opening);
  }

  saveRecipient(): void {
    if (this.recipientForm.invalid) return;
    const raw = this.recipientForm.getRawValue();
    this.store.updateBookingDeliveryRecipient(this.booking().id, {
      fullName: raw.fullName ?? '',
      phone: raw.phone ?? '',
      relationship: raw.relationship ?? undefined,
    });
    const updatedBooking = this.store.getBooking(this.booking().id);
    if (updatedBooking) {
      this.logistics.refreshLegContactsFromBooking(updatedBooking, this.provider());
    }
    this.showRecipientForm.set(false);
  }

  clearAlternateRecipient(): void {
    this.store.updateBookingDeliveryRecipient(this.booking().id, undefined);
    const updatedBooking = this.store.getBooking(this.booking().id);
    if (updatedBooking) {
      this.logistics.refreshLegContactsFromBooking(updatedBooking, this.provider());
    }
    this.showRecipientForm.set(false);
  }
}
