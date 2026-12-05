import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {LogisticsDispatchLeg, LogisticsLegType} from '../../core/logistics.models';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {VokkoStore} from '../../core/vokko-store';
import {ProviderCallModal} from '../../shared/provider-call-modal';
import {coordsForArea, MapPin, MapRiderMarker, VokkoMap} from '../../shared/vokko-map';

@Component({
  selector: 'app-rider-tracking-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoMap, ProviderCallModal],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] flex flex-col">
      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <!-- Top Map Viewport (Gokada-style full-bleed upper half) -->
          <div class="relative w-full flex-1 min-h-[54vh] lg:min-h-[60vh] flex flex-col">
            <app-vokko-map
              mode="tracking"
              [pickupPin]="pickupPin()"
              [destinationPin]="destinationPin()"
              [riderPin]="liveRiderMarker()"
              [showLiveRoute]="showLiveRoute()"
              [unavailableMessage]="liveTrackingUnavailableMsg()"
              containerClass="flex-1 min-h-[54vh] lg:min-h-[60vh] rounded-none border-x-0 border-t-0"
            />

            <!-- Minimalist Floating Top Bar -->
            <div class="absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
              <div class="flex items-center gap-2 pointer-events-auto">
                <a
                  routerLink="/bookings"
                  aria-label="Back to bookings"
                  class="w-11 h-11 rounded-full bg-white/95 backdrop-blur-md border border-[#E6E6DF] shadow-md flex items-center justify-center text-[#111113] hover:border-[#F5B800]"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">arrow_back</mat-icon>
                </a>
                <div class="px-3.5 py-2 rounded-full bg-white/95 backdrop-blur-md border border-[#E6E6DF] shadow-md">
                  <p class="text-[12px] font-bold text-[#111113] tabular-nums leading-none">
                    {{ bk.reference }}
                  </p>
                  <p class="text-[10px] font-semibold text-[#8A5E00] mt-0.5 leading-none">
                    {{ activeLegType() === 'provider_to_customer' ? 'Return delivery' : 'Pickup delivery' }}
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-2 pointer-events-auto">
                <a
                  [routerLink]="['/bookings', bk.id]"
                  class="min-h-[40px] px-3.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E6E6DF] shadow-md text-[12px] font-semibold text-[#111113] hover:border-[#F5B800] inline-flex items-center gap-1.5"
                >
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-[#8A5E00]">receipt_long</mat-icon>
                  <span>Order details</span>
                </a>

                <button
                  type="button"
                  (click)="showSimulator.set(!showSimulator())"
                  [attr.aria-expanded]="showSimulator()"
                  class="min-h-[40px] px-3 rounded-full bg-white/95 backdrop-blur-md border border-[#E6E6DF] shadow-md text-[11px] font-semibold text-[#5E5E64] hover:text-[#111113] inline-flex items-center gap-1"
                >
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">tune</mat-icon>
                  <span class="hidden sm:inline">Demo controls</span>
                </button>
              </div>
            </div>

            <!-- Collapsible Mock Logistics Simulator (discreet testing drawer) -->
            @if (showSimulator()) {
              <div class="absolute top-16 right-3 z-40 w-[300px] max-w-[calc(100vw-24px)] bg-white/98 backdrop-blur-md border border-[#E4DFC8] rounded-[18px] p-4 shadow-xl space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-[12px] font-bold text-[#111113]">Mock Logistics Simulator</p>
                    <p class="text-[10px] text-[#5E5E64]">Test simulated dispatch & fallback events</p>
                  </div>
                  <button
                    type="button"
                    (click)="showSimulator.set(false)"
                    aria-label="Close demo controls"
                    class="w-7 h-7 rounded-lg flex items-center justify-center text-[#5E5E64]"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
                  </button>
                </div>

                @if (leg2()) {
                  <div class="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      (click)="selectedLegOverride.set('customer_to_provider')"
                      class="h-8 rounded-lg text-[11px] font-semibold border"
                      [class]="
                        activeLegType() === 'customer_to_provider'
                          ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                          : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64]'
                      "
                    >
                      Leg 1 (Pickup)
                    </button>
                    <button
                      type="button"
                      (click)="selectedLegOverride.set('provider_to_customer')"
                      class="h-8 rounded-lg text-[11px] font-semibold border"
                      [class]="
                        activeLegType() === 'provider_to_customer'
                          ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                          : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64]'
                      "
                    >
                      Leg 2 (Return)
                    </button>
                  </div>
                }

                <div class="flex items-center justify-between text-[11px]">
                  <span class="text-[#5E5E64] font-medium">API live GPS supported</span>
                  <button
                    type="button"
                    (click)="simLiveLocation.set(!simLiveLocation())"
                    class="px-2.5 py-1 rounded-md font-semibold border"
                    [class]="
                      simLiveLocation()
                        ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                        : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64]'
                    "
                  >
                    {{ simLiveLocation() ? 'On' : 'Off' }}
                  </button>
                </div>

                @if (activeLeg(); as currentLeg) {
                  <div class="grid grid-cols-2 gap-1.5">
                    @if (!currentLeg.dispatchId) {
                      <button
                        type="button"
                        (click)="requestCurrentLegDispatch()"
                        class="col-span-2 h-9 rounded-lg bg-[#F5B800] text-black text-[12px] font-semibold"
                      >
                        Request dispatch
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="simEvent('rider_assigned')"
                        class="h-8 rounded-lg bg-[#FAFAF7] border border-[#E6E6DF] text-[11px] font-semibold text-[#111113]"
                      >
                        Assign rider
                      </button>
                      <button
                        type="button"
                        (click)="simEvent('rider_heading_to_pickup')"
                        class="h-8 rounded-lg bg-[#FAFAF7] border border-[#E6E6DF] text-[11px] font-semibold text-[#111113]"
                      >
                        Rider on way
                      </button>
                      <button
                        type="button"
                        (click)="simEvent('rider_arrived')"
                        class="h-8 rounded-lg bg-[#FAFAF7] border border-[#E6E6DF] text-[11px] font-semibold text-[#111113]"
                      >
                        Rider arrived
                      </button>
                      <button
                        type="button"
                        (click)="simEvent('in_transit')"
                        class="h-8 rounded-lg bg-[#FAFAF7] border border-[#E6E6DF] text-[11px] font-semibold text-[#111113]"
                      >
                        In transit
                      </button>
                      <button
                        type="button"
                        (click)="simEvent('arrived_at_destination')"
                        class="col-span-2 h-8 rounded-lg bg-[#FEF6D8] border border-[#FDE68A] text-[11px] font-semibold text-[#8A5E00]"
                      >
                        Reached destination (ask confirmation)
                      </button>
                      <button
                        type="button"
                        (click)="triggerTimeoutFallback()"
                        class="col-span-2 h-8 rounded-lg bg-[#FFF5DF] border border-[#EED9A5] text-[11px] font-semibold text-[#C78316]"
                      >
                        Simulate customer timeout fallback
                      </button>
                    }
                  </div>
                }

                <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-between gap-2">
                  @if (canStartReturn()) {
                    <button
                      type="button"
                      (click)="requestReturnDispatch()"
                      class="flex-1 h-8 rounded-lg bg-[#F5B800] text-black text-[11px] font-semibold"
                    >
                      Dispatch return rider
                    </button>
                  }
                  <a
                    routerLink="/provider"
                    class="h-8 px-2.5 rounded-lg border border-[#E4DFC8] text-[11px] font-semibold text-[#8A5E00] inline-flex items-center"
                  >
                    Provider portal
                  </a>
                </div>
              </div>
            }
          </div>

          <!-- Compact Bottom Rider & Verification Sheet (Strict Gokada Minimalism) -->
          <section class="relative z-30 -mt-5 bg-white border-t border-[#E6E6DF] rounded-t-[26px] shadow-[0_-8px_28px_rgba(17,17,19,0.08)] px-5 pt-3 pb-7">
            <div class="w-10 h-1 bg-[#E6E6DF] rounded-full mx-auto mb-3.5"></div>

            <div class="max-w-xl mx-auto space-y-4">
              @if (activeLeg(); as leg) {
                <!-- 1. Pickup Verification Prompt -->
                @if (leg.state === 'awaiting_pickup_confirmation') {
                  <div class="space-y-3">
                    <div>
                      <h1 class="text-[20px] font-extrabold text-[#111113] leading-snug">
                        Has the rider picked up your items?
                      </h1>
                      @if (leg.rider; as rider) {
                        <p class="text-[14px] text-[#5E5E64] mt-0.5">
                          Rider: <span class="font-semibold text-[#111113]">{{ rider.name }}</span>
                        </p>
                      }
                    </div>

                    <div class="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        [disabled]="isBusy()"
                        (click)="confirmPickup(true)"
                        class="min-h-[50px] px-4 rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold transition-colors disabled:opacity-60"
                      >
                        Yes, items picked up
                      </button>
                      <button
                        type="button"
                        [disabled]="isBusy()"
                        (click)="showPickupIssue.set(!showPickupIssue())"
                        class="min-h-[50px] px-4 rounded-[14px] bg-white border border-[#E4DFC8] text-[#111113] text-[14px] font-semibold hover:border-[#D64545] transition-colors"
                      >
                        No, not yet
                      </button>
                    </div>

                    @if (showPickupIssue()) {
                      <div class="p-3 rounded-[14px] bg-[#FDECEC]/65 border border-[#F5B7B7] space-y-2.5">
                        <p class="text-[13px] text-[#111113] font-medium">
                          Confirm if the rider has not collected your items so departure stays paused.
                        </p>
                        <button
                          type="button"
                          (click)="confirmPickup(false)"
                          class="w-full h-11 rounded-[12px] bg-[#D64545] text-white text-[13px] font-semibold"
                        >
                          Confirm items not picked up
                        </button>
                      </div>
                    }
                  </div>
                } @else if (leg.state === 'awaiting_delivery_confirmation') {
                  <!-- 2. Delivery Verification Prompt -->
                  <div class="space-y-3">
                    <div>
                      <h1 class="text-[20px] font-extrabold text-[#111113] leading-snug">
                        Has your order been delivered?
                      </h1>
                      @if (leg.rider; as rider) {
                        <p class="text-[14px] text-[#5E5E64] mt-0.5">
                          Rider: <span class="font-semibold text-[#111113]">{{ rider.name }}</span>
                        </p>
                      }
                      @if (leg.deliveryVerification.fallbackTriggeredAt) {
                        <p class="text-[12px] text-[#C78316] font-semibold mt-1">
                          Confirmation reminder sent · Provider receiving confirmation also available
                        </p>
                      }
                    </div>

                    <div class="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        [disabled]="isBusy()"
                        (click)="confirmDelivery(true)"
                        class="min-h-[50px] px-4 rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold transition-colors disabled:opacity-60"
                      >
                        Yes, order delivered
                      </button>
                      <button
                        type="button"
                        [disabled]="isBusy()"
                        (click)="showDeliveryIssue.set(!showDeliveryIssue())"
                        class="min-h-[50px] px-4 rounded-[14px] bg-white border border-[#E4DFC8] text-[#111113] text-[14px] font-semibold hover:border-[#D64545] transition-colors"
                      >
                        No, not yet
                      </button>
                    </div>

                    @if (showDeliveryIssue()) {
                      <div class="p-3 rounded-[14px] bg-[#FDECEC]/65 border border-[#F5B7B7] space-y-2.5">
                        <p class="text-[13px] text-[#111113] font-medium">
                          Payment remains safely held while support investigates.
                        </p>
                        <button
                          type="button"
                          (click)="confirmDelivery(false)"
                          class="w-full h-11 rounded-[12px] bg-[#D64545] text-white text-[13px] font-semibold"
                        >
                          Report items not received
                        </button>
                      </div>
                    }
                  </div>
                } @else {
                  <!-- 3. Standard Minimal Rider / Arrival Card -->
                  <div class="space-y-4">
                    <div>
                      <h1 class="text-[20px] font-extrabold text-[#111113] leading-snug">
                        {{ etaHeadline(leg) }}
                      </h1>
                      @if (!leg.liveLocationSupported && leg.rider) {
                        <p class="text-[13px] text-[#5E5E64] mt-0.5">
                          Live map tracking unavailable for this rider
                        </p>
                      }
                    </div>

                    @if (leg.rider; as rider) {
                      <div class="flex items-center justify-between gap-3 pt-1">
                        <div class="flex items-center gap-3 min-w-0">
                          <div class="w-12 h-12 rounded-full bg-[#FEF6D8] border border-[#FDE68A] text-[#8A5E00] flex items-center justify-center shrink-0">
                            <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">two_wheeler</mat-icon>
                          </div>
                          <div class="min-w-0">
                            <p class="text-[12px] font-medium text-[#5E5E64]">Your rider</p>
                            <p class="text-[16px] font-bold text-[#111113] truncate">{{ rider.name }}</p>
                          </div>
                        </div>

                        <div class="flex items-center gap-2 shrink-0">
                          @if (rider.phoneAuthorized && rider.phone) {
                            <button
                              type="button"
                              (click)="showCallModal.set(true)"
                              class="min-h-[44px] px-4 rounded-full bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
                              <span>Call</span>
                            </button>
                          }
                          @if (rider.chatSupported) {
                            <a
                              [routerLink]="['/bookings', bk.id, 'chat']"
                              class="min-h-[44px] px-4 rounded-full bg-[#FAFAF7] border border-[#E4DFC8] hover:border-[#F5B800] text-[#111113] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">chat_bubble_outline</mat-icon>
                              <span>Chat</span>
                            </a>
                          }
                        </div>
                      </div>
                    } @else if (!leg.dispatchId) {
                      <button
                        type="button"
                        [disabled]="isBusy()"
                        (click)="requestCurrentLegDispatch()"
                        class="w-full h-[50px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold transition-colors disabled:opacity-60"
                      >
                        Request rider pickup
                      </button>
                    } @else {
                      <div class="flex items-center gap-3 text-[14px] text-[#5E5E64]">
                        <span class="w-10 h-10 rounded-full bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                          <mat-icon class="!text-[20px] !w-5 !h-5">search</mat-icon>
                        </span>
                        <span>Matching you with an available rider nearby</span>
                      </div>
                    }

                    @if (leg.state === 'items_delivered_to_provider' && canStartReturn()) {
                      <button
                        type="button"
                        [disabled]="isBusy()"
                        (click)="requestReturnDispatch()"
                        class="w-full h-[48px] rounded-[14px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[14px] font-semibold transition-colors"
                      >
                        Request return delivery rider
                      </button>
                    }

                    @if (leg.state === 'items_delivered_to_recipient') {
                      <a
                        [routerLink]="['/bookings', bk.id, 'review']"
                        class="w-full h-[48px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold flex items-center justify-center"
                      >
                        Rate your service
                      </a>
                    }
                  </div>
                }
              }

              @if (errorMessage(); as err) {
                <p class="text-[12px] font-semibold text-[#D64545]">{{ err }}</p>
              }
            </div>
          </section>

          @if (showCallModal() && activeLeg()?.rider?.phone) {
            <app-provider-call-modal
              [provider]="prov"
              [serviceName]="'Rider: ' + activeLeg()!.rider!.name"
              [bookingRef]="bk.reference"
              (closed)="showCallModal.set(false)"
            />
          }
        }
      } @else {
        <main class="max-w-md mx-auto px-5 py-16 text-center space-y-4">
          <p class="text-[15px] text-[#5E5E64]">Booking not found.</p>
          <a
            routerLink="/bookings"
            class="inline-flex items-center justify-center h-12 px-6 rounded-[14px] bg-[#F5B800] text-black text-[14px] font-semibold"
          >
            Back to bookings
          </a>
        </main>
      }
    </div>
  `,
})
export class RiderTrackingPage implements OnDestroy {
  readonly store = inject(VokkoStore);
  private readonly logistics = inject(LogisticsTrackingService);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly showSimulator = signal(false);
  readonly simLiveLocation = signal(true);
  readonly showPickupIssue = signal(false);
  readonly showDeliveryIssue = signal(false);
  readonly showCallModal = signal(false);
  readonly selectedLegOverride = signal<LogisticsLegType | null>(null);

  private disconnectSse: (() => void) | null = null;

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly logisticsRecord = computed(() => {
    const bk = this.booking();
    const prov = this.provider();
    if (!bk || !prov) return null;
    return this.logistics.getBookingLogistics(bk, prov);
  });

  readonly leg1 = computed(() => this.logisticsRecord()?.legs.customer_to_provider);
  readonly leg2 = computed(() => this.logisticsRecord()?.legs.provider_to_customer);

  readonly activeLegType = computed<LogisticsLegType>(() => {
    const override = this.selectedLegOverride();
    if (override && (override === 'customer_to_provider' || this.leg2())) {
      return override;
    }
    return this.leg2() ? 'provider_to_customer' : 'customer_to_provider';
  });

  readonly activeLeg = computed(() =>
    this.activeLegType() === 'provider_to_customer' ? this.leg2() : this.leg1(),
  );

  readonly isBusy = computed(() => Boolean(this.logistics.loadingBookingIds()[this.bookingId()]));
  readonly errorMessage = computed(() => this.logistics.errorByBooking()[this.bookingId()] ?? null);

  readonly pickupPin = computed<MapPin>(() => {
    const leg = this.activeLeg();
    const area = leg?.pickupContact.area ?? this.booking()?.address.area ?? 'Victoria Island';
    const coords = leg?.pickupCoords ?? coordsForArea(area);
    return {
      label: this.activeLegType() === 'provider_to_customer' ? 'Provider' : 'Pickup',
      area,
      x: coords.x,
      y: coords.y,
    };
  });

  readonly destinationPin = computed<MapPin | null>(() => {
    const leg = this.activeLeg();
    if (!leg) return null;
    const area = leg.deliveryContact.area;
    const coords = leg.destinationCoords ?? coordsForArea(area);
    return {
      label: this.activeLegType() === 'provider_to_customer' ? 'You' : 'Provider',
      area,
      x: coords.x,
      y: coords.y,
    };
  });

  readonly liveRiderMarker = computed<MapRiderMarker | null>(() => {
    const leg = this.activeLeg();
    if (!leg || !leg.liveLocationSupported || !leg.rider?.liveCoords) {
      return null;
    }
    return {
      name: leg.rider.name,
      x: leg.rider.liveCoords.x,
      y: leg.rider.liveCoords.y,
      etaMinutes: leg.rider.etaMinutes,
    };
  });

  readonly showLiveRoute = computed(() => Boolean(this.liveRiderMarker()));

  readonly liveTrackingUnavailableMsg = computed(() => {
    const leg = this.activeLeg();
    if (!leg || !leg.rider) return null;
    if (!leg.liveLocationSupported || !leg.rider.liveCoords) {
      return 'Live rider location unavailable';
    }
    return null;
  });

  readonly canStartReturn = computed(() => {
    const bk = this.booking();
    if (!bk) return false;
    return this.logistics.canRequestDispatch(bk, 'provider_to_customer', this.leg2()).allowed;
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.bookingId.set(p.get('bookingId') ?? '');
    });

    effect(() => {
      const id = this.bookingId();
      if (!id) return;
      this.disconnectSse?.();
      void this.logistics.syncFromBackend(id);
      this.disconnectSse = this.logistics.connectRealtimeUpdates(id);
    });
  }

  ngOnDestroy(): void {
    this.disconnectSse?.();
  }

  etaHeadline(leg: LogisticsDispatchLeg): string {
    if (leg.rider?.etaMinutes && leg.state === 'rider_on_the_way') {
      return `Your rider will arrive in ${leg.rider.etaMinutes} minutes`;
    }
    return this.logistics.getSimpleCustomerHeadline(leg);
  }

  async requestCurrentLegDispatch(): Promise<void> {
    const bk = this.booking();
    const prov = this.provider();
    if (!bk || !prov) return;
    await this.logistics.requestDispatch(bk, prov, this.activeLegType());
  }

  async requestReturnDispatch(): Promise<void> {
    const bk = this.booking();
    const prov = this.provider();
    if (!bk || !prov) return;
    const res = await this.logistics.requestDispatch(bk, prov, 'provider_to_customer');
    if (res.ok) {
      this.selectedLegOverride.set('provider_to_customer');
    }
  }

  async simEvent(event: 'rider_assigned' | 'rider_heading_to_pickup' | 'rider_arrived' | 'in_transit' | 'arrived_at_destination'): Promise<void> {
    const bk = this.booking();
    if (!bk) return;
    await this.logistics.simulateDispatchEvent(bk, this.activeLegType(), event, {
      liveLocationSupported: this.simLiveLocation(),
    });
  }

  async triggerTimeoutFallback(): Promise<void> {
    const bk = this.booking();
    if (!bk) return;
    await this.logistics.triggerCustomerTimeoutFallback(bk, this.activeLegType());
  }

  async confirmPickup(confirmed: boolean): Promise<void> {
    const bk = this.booking();
    if (!bk) return;
    this.showPickupIssue.set(false);
    await this.logistics.verifyPickup(
      bk,
      this.activeLegType(),
      confirmed,
      confirmed ? undefined : 'Customer reported items were not picked up.',
    );
  }

  async confirmDelivery(confirmed: boolean): Promise<void> {
    const bk = this.booking();
    if (!bk) return;
    this.showDeliveryIssue.set(false);
    await this.logistics.verifyDelivery(
      bk,
      this.activeLegType(),
      confirmed,
      {name: this.store.profile().fullName, role: 'customer'},
      confirmed ? undefined : 'Customer reported order was not delivered.',
    );
  }
}
