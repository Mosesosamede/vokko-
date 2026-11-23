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
        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-5 space-y-4">
          <!-- Header -->
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="w-8 h-8 rounded-[10px] bg-[#E6F4EF] text-[#087F5B] flex items-center justify-center shrink-0">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">local_shipping</mat-icon>
                </span>
                <div>
                  <h3 class="text-[16px] font-bold text-[#17211D]">Logistics tracking</h3>
                  <p class="text-[12px] text-[#75827C]">
                    Two-leg pickup & return dispatch
                  </p>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2">
              @if (isLoading()) {
                <span class="text-[11px] font-semibold text-[#087F5B] inline-flex items-center gap-1">
                  <mat-icon class="!text-[14px] !w-3.5 !h-3.5 animate-spin">sync</mat-icon>
                  <span>Syncing</span>
                </span>
              } @else if (record.realtimeConnected) {
                <span class="text-[11px] font-semibold text-[#087F5B] bg-[#E6F4EF] px-2.5 py-1 rounded-[8px]">
                  Live updates on
                </span>
              }
            </div>
          </div>

          <!-- Error Banner -->
          @if (sectionError(); as errMsg) {
            <div class="rounded-[12px] bg-[#FDECEC] border border-[#F5C2C2] p-3 flex items-start justify-between gap-2.5">
              <div class="flex items-start gap-2">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#D64545] mt-0.5 shrink-0">warning</mat-icon>
                <p class="text-[12px] font-medium text-[#17211D]">{{ errMsg }}</p>
              </div>
              <button
                type="button"
                (click)="clearError()"
                aria-label="Dismiss logistics error"
                class="text-[#75827C] hover:text-[#17211D]"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
              </button>
            </div>
          }

          <!-- Empty state when Pickup & Delivery is disabled on a laundry booking -->
          @if (!booking().pickupDeliveryIncluded && !record.legs.customer_to_provider) {
            <div class="rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] p-4 space-y-3">
              <p class="text-[14px] font-semibold text-[#17211D]">
                Self drop-off & collection selected
              </p>
              <p class="text-[12px] text-[#75827C] leading-relaxed">
                This booking is currently set for drop-off at {{ provider().name }}. Enable doorstep pickup & return delivery to dispatch a rider.
              </p>
              @if (booking().paymentStatus !== 'paid' && booking().status !== 'cancelled') {
                <button
                  type="button"
                  (click)="store.toggleBookingPickupDelivery(booking().id)"
                  class="min-h-[44px] px-4 rounded-[12px] bg-[#E6F4EF] hover:bg-[#B7E4D4]/70 text-[#087F5B] text-[13px] font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add_circle_outline</mat-icon>
                  <span>Enable doorstep pickup & return</span>
                </button>
              }
            </div>
          } @else {
            <!-- Two-Leg Selector Tabs -->
            <div class="grid grid-cols-2 gap-2 bg-[#F8FAF9] p-1 rounded-[14px] border border-[#E8EEEB]">
              <button
                type="button"
                (click)="activeLegTab.set('customer_to_provider')"
                class="min-h-[44px] px-3 py-2 rounded-[11px] text-left transition-all"
                [class]="
                  activeLegTab() === 'customer_to_provider'
                    ? 'bg-white border border-[#DCE8E2] shadow-xs text-[#17211D]'
                    : 'text-[#75827C] hover:text-[#17211D]'
                "
              >
                <p class="text-[11px] font-bold uppercase tracking-[0.04em] text-[#087F5B]">
                  Leg 1 · Pickup
                </p>
                <p class="text-[12px] font-semibold truncate mt-0.5">
                  {{ leg1TabLabel() }}
                </p>
              </button>

              <button
                type="button"
                (click)="activeLegTab.set('provider_to_customer')"
                class="min-h-[44px] px-3 py-2 rounded-[11px] text-left transition-all"
                [class]="
                  activeLegTab() === 'provider_to_customer'
                    ? 'bg-white border border-[#DCE8E2] shadow-xs text-[#17211D]'
                    : 'text-[#75827C] hover:text-[#17211D]'
                "
              >
                <p class="text-[11px] font-bold uppercase tracking-[0.04em] text-[#087F5B]">
                  Leg 2 · Return
                </p>
                <p class="text-[12px] font-semibold truncate mt-0.5">
                  {{ leg2TabLabel() }}
                </p>
              </button>
            </div>

            <!-- Leg 1: Customer to Provider -->
            @if (activeLegTab() === 'customer_to_provider') {
              @if (record.legs.customer_to_provider; as leg1) {
                <app-logistics-leg-card
                  [leg]="leg1"
                  [canRequestDispatch]="leg1Guard().allowed"
                  [blockedReason]="leg1Guard().reason"
                  [busy]="isLoading()"
                  [nextSuggestedEvent]="logistics.getNextLogicalSimulatedEvent(leg1)"
                  (requestDispatch)="requestLegDispatch('customer_to_provider')"
                  (simulateEvent)="onSimulateEvent('customer_to_provider', $event)"
                />
              }
            }

            <!-- Leg 2: Provider to Customer (Return Delivery) -->
            @if (activeLegTab() === 'provider_to_customer') {
              <!-- Delivery Recipient Configuration (Customer or Alternate Recipient) -->
              <div class="rounded-[14px] bg-[#F8FAF9] border border-[#E8EEEB] p-3.5 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-[12px] font-bold text-[#17211D]">Return delivery recipient</p>
                    <p class="text-[12px] text-[#75827C]">
                      @if (booking().deliveryRecipient; as alt) {
                        Receiving by {{ alt.fullName }} ({{ alt.phone }})
                      } @else {
                        Receiving by {{ store.profile().fullName }} ({{ store.profile().phone }})
                      }
                    </p>
                  </div>
                  @if (!isLeg2Active()) {
                    <button
                      type="button"
                      (click)="toggleRecipientEditor()"
                      class="min-h-[36px] px-2.5 rounded-[10px] bg-white border border-[#DCE8E2] text-[12px] font-semibold text-[#087F5B]"
                    >
                      {{ showRecipientForm() ? 'Cancel' : (booking().deliveryRecipient ? 'Change' : 'Someone else?') }}
                    </button>
                  }
                </div>

                @if (showRecipientForm() && !isLeg2Active()) {
                  <form [formGroup]="recipientForm" (ngSubmit)="saveRecipient()" class="space-y-2.5 pt-2 border-t border-[#E8EEEB]">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label for="leg2-recipient-name" class="block text-[11px] font-semibold text-[#75827C] mb-1">
                          Recipient full name
                        </label>
                        <input
                          id="leg2-recipient-name"
                          type="text"
                          formControlName="fullName"
                          placeholder="e.g. Chidinma Adeyemi"
                          class="w-full h-[44px] px-3 rounded-[10px] bg-white border border-[#E1E9E5] text-[13px]"
                        />
                      </div>
                      <div>
                        <label for="leg2-recipient-phone" class="block text-[11px] font-semibold text-[#75827C] mb-1">
                          Recipient phone number
                        </label>
                        <input
                          id="leg2-recipient-phone"
                          type="tel"
                          formControlName="phone"
                          placeholder="+234 80..."
                          class="w-full h-[44px] px-3 rounded-[10px] bg-white border border-[#E1E9E5] text-[13px]"
                        />
                      </div>
                    </div>
                    <div>
                      <label for="leg2-recipient-rel" class="block text-[11px] font-semibold text-[#75827C] mb-1">
                        Relationship or handover note (optional)
                      </label>
                      <input
                        id="leg2-recipient-rel"
                        type="text"
                        formControlName="relationship"
                        placeholder="e.g. Spouse, Estate concierge, Office front desk"
                        class="w-full h-[44px] px-3 rounded-[10px] bg-white border border-[#E1E9E5] text-[13px]"
                      />
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        [disabled]="recipientForm.invalid"
                        class="min-h-[40px] px-4 rounded-[10px] bg-[#087F5B] disabled:opacity-50 text-white text-[12px] font-semibold"
                      >
                        Save recipient
                      </button>
                      @if (booking().deliveryRecipient) {
                        <button
                          type="button"
                          (click)="clearAlternateRecipient()"
                          class="min-h-[40px] px-3 rounded-[10px] bg-white border border-[#E8EEEB] text-[#75827C] text-[12px] font-semibold"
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
                  [canRequestDispatch]="leg2Guard().allowed"
                  [blockedReason]="leg2Guard().reason"
                  [busy]="isLoading()"
                  [nextSuggestedEvent]="logistics.getNextLogicalSimulatedEvent(leg2)"
                  (requestDispatch)="requestLegDispatch('provider_to_customer')"
                  (simulateEvent)="onSimulateEvent('provider_to_customer', $event)"
                />
              } @else {
                <!-- Empty state for Return Leg before dispatch creation -->
                <div class="rounded-[16px] bg-[#F8FAF9] border border-[#E8EEEB] p-4 space-y-3">
                  <div class="flex items-start gap-3">
                    <div class="w-10 h-10 rounded-[12px] bg-white border border-[#E8EEEB] text-[#087F5B] flex items-center justify-center shrink-0">
                      <mat-icon class="!text-[20px] !w-5 !h-5">assignment_return</mat-icon>
                    </div>
                    <div>
                      <p class="text-[15px] font-bold text-[#17211D]">
                        Return delivery not yet dispatched
                      </p>
                      <p class="text-[12px] text-[#75827C] mt-0.5 leading-relaxed">
                        Once {{ provider().name }} completes your {{ booking().serviceName }}, a separate return dispatch is created with reversed contacts:
                        pickup from <span class="font-semibold text-[#17211D]">{{ provider().facilityAddress.street }}</span> and delivery to
                        <span class="font-semibold text-[#17211D]">{{ returnRecipientSummary() }}</span>.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    [disabled]="!leg2Guard().allowed || isLoading()"
                    (click)="requestLegDispatch('provider_to_customer')"
                    class="w-full h-[48px] rounded-[12px] bg-[#087F5B] hover:bg-[#066447] disabled:bg-[#DCE8E2] disabled:text-[#75827C] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">local_shipping</mat-icon>
                    <span>Create return delivery dispatch</span>
                  </button>

                  @if (!leg2Guard().allowed && leg2Guard().reason) {
                    <p class="text-[12px] text-[#75827C] text-center">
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
    if (!leg2) return 'Awaiting completion';
    return this.logistics.getCustomerStateLabel(leg2.state);
  });

  readonly returnRecipientSummary = computed(() => {
    const bk = this.booking();
    if (bk.deliveryRecipient?.fullName) {
      return `${bk.deliveryRecipient.fullName} (${bk.address.area})`;
    }
    return `${this.store.profile().fullName} (${bk.address.area})`;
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
    evt: {event: LogisticsDispatchEventType; liveLocationSupported: boolean},
  ): void {
    void this.logistics.simulateDispatchEvent(this.booking(), legType, evt.event, {
      liveLocationSupported: evt.liveLocationSupported,
    });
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
