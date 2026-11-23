import {HttpClient} from '@angular/common/http';
import {inject, Injectable, signal} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {
  AssignedRiderInfo,
  BookingLogisticsRecord,
  CustomerLogisticsState,
  LogisticsContactEndpoint,
  LogisticsCreateDispatchInput,
  LogisticsDispatchEventType,
  LogisticsDispatchLeg,
  LogisticsLegType,
  LogisticsTimelineEntry,
} from './logistics.models';
import {Booking, ProviderBrand} from './models';
import {VokkoStore} from './vokko-store';

const LOGISTICS_STORAGE_KEY = 'vokko_logistics_state_v1';

const TERMINAL_STATES: ReadonlySet<CustomerLogisticsState> = new Set([
  'pickup_scheduled',
  'items_delivered_to_provider',
  'items_delivered_to_recipient',
  'dispatch_failed',
  'dispatch_cancelled',
]);

const FALLBACK_SIMULATED_RIDERS: AssignedRiderInfo[] = [
  {
    riderId: 'rdr-kwik-408',
    name: 'Chinedu Okafor',
    vehicleType: 'Dispatch Motorbike',
    vehicleRegistration: 'LND-418-QA',
    etaLabel: '14 mins',
    contactSupported: true,
    contactAuthorized: true,
    contactPhone: '+234 809 551 2409',
  },
  {
    riderId: 'rdr-kwik-719',
    name: 'Sadiq Abdullahi',
    vehicleType: 'Compact Delivery Van',
    vehicleRegistration: 'EKY-204-XP',
    etaLabel: '11 mins',
    contactSupported: true,
    contactAuthorized: false,
  },
];

@Injectable({providedIn: 'root'})
export class LogisticsTrackingService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(VokkoStore);

  private readonly legsByBooking = signal<
    Record<string, Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>>
  >({});

  readonly loadingBookingIds = signal<Record<string, boolean>>({});
  readonly errorByBooking = signal<Record<string, string | null>>({});
  readonly realtimeConnectedByBooking = signal<Record<string, boolean>>({});

  private eventSources = new Map<string, EventSource>();

  constructor() {
    this.restoreFromStorage();
  }

  isBookingEligible(booking: Booking): boolean {
    if (booking.status === 'cancelled') {
      return Boolean(this.getLeg(booking.id, 'customer_to_provider'));
    }
    return (
      booking.pickupDeliveryIncluded ||
      this.store.isLaundryCategory(booking.categoryId) ||
      Boolean(this.getLeg(booking.id, 'customer_to_provider'))
    );
  }

  getLeg(bookingId: string, legType: LogisticsLegType): LogisticsDispatchLeg | undefined {
    return this.legsByBooking()[bookingId]?.[legType];
  }

  getBookingLogistics(booking: Booking, provider: ProviderBrand): BookingLogisticsRecord {
    const existingMap = this.legsByBooking()[booking.id] ?? {};
    const leg1 =
      existingMap.customer_to_provider ??
      (booking.pickupDeliveryIncluded
        ? this.buildScheduledPreviewLeg(booking, provider, 'customer_to_provider')
        : undefined);
    const leg2 = existingMap.provider_to_customer;

    const serviceCompletedForReturn =
      booking.status === 'awaiting_confirmation' ||
      booking.status === 'completed' ||
      leg1?.state === 'items_delivered_to_provider';

    return {
      bookingId: booking.id,
      eligible: this.isBookingEligible(booking),
      serviceCompletedForReturn,
      legs: {
        customer_to_provider: leg1,
        provider_to_customer: leg2,
      },
      realtimeChannel: `logistics:booking:${booking.id}`,
      realtimeConnected: Boolean(this.realtimeConnectedByBooking()[booking.id]),
    };
  }

  isLegDispatchActive(leg?: LogisticsDispatchLeg): boolean {
    if (!leg || !leg.dispatchId) return false;
    return !TERMINAL_STATES.has(leg.state);
  }

  canRequestDispatch(
    booking: Booking,
    legType: LogisticsLegType,
    existingLeg?: LogisticsDispatchLeg,
  ): {allowed: boolean; reason?: string} {
    if (booking.status === 'cancelled') {
      return {allowed: false, reason: 'Booking has been cancelled.'};
    }
    if (!booking.pickupDeliveryIncluded) {
      return {allowed: false, reason: 'Pickup & delivery is not enabled on this booking.'};
    }
    if (this.isLegDispatchActive(existingLeg)) {
      return {
        allowed: false,
        reason: `Active dispatch ${existingLeg?.dispatchId} is already in progress for this leg.`,
      };
    }
    if (
      legType === 'customer_to_provider' &&
      existingLeg?.state === 'items_delivered_to_provider'
    ) {
      return {allowed: false, reason: 'Items have already been delivered to the provider.'};
    }
    if (
      legType === 'provider_to_customer' &&
      existingLeg?.state === 'items_delivered_to_recipient'
    ) {
      return {allowed: false, reason: 'Return delivery has already been completed.'};
    }
    if (legType === 'provider_to_customer') {
      const leg1 = this.getLeg(booking.id, 'customer_to_provider');
      const leg1Delivered = leg1?.state === 'items_delivered_to_provider';
      const serviceDone =
        booking.status === 'awaiting_confirmation' || booking.status === 'completed';
      if (!leg1Delivered && !serviceDone) {
        return {
          allowed: false,
          reason:
            'Return delivery dispatch can be requested once Leg 1 reaches the provider or service is completed.',
        };
      }
    }
    return {allowed: true};
  }

  buildContactsForLeg(
    booking: Booking,
    provider: ProviderBrand,
    legType: LogisticsLegType,
  ): {pickupContact: LogisticsContactEndpoint; deliveryContact: LogisticsContactEndpoint} {
    const profile = this.store.profile();
    const customerEndpoint: LogisticsContactEndpoint = {
      name: profile.fullName,
      roleLabel: 'Customer',
      phone: profile.phone,
      phoneAuthorized: true,
      addressLine: booking.address.street,
      area: booking.address.area,
      city: booking.address.city,
      instructions: booking.address.instructions || undefined,
    };

    const providerEndpoint: LogisticsContactEndpoint = {
      name: provider.dispatchContactName || provider.name,
      roleLabel: provider.name,
      phone: provider.phone,
      phoneAuthorized: true,
      addressLine: provider.facilityAddress.street,
      area: provider.facilityAddress.area,
      city: provider.facilityAddress.city,
      instructions: provider.facilityAddress.instructions || undefined,
    };

    if (legType === 'customer_to_provider') {
      return {
        pickupContact: {
          ...customerEndpoint,
          roleLabel: 'Pickup contact (Sender)',
        },
        deliveryContact: {
          ...providerEndpoint,
          roleLabel: `Delivery recipient (${provider.name})`,
        },
      };
    }

    const alt = booking.deliveryRecipient;
    const hasAlternate = Boolean(alt?.fullName?.trim() && alt?.phone?.trim());
    const returnRecipient: LogisticsContactEndpoint = hasAlternate
      ? {
          name: alt!.fullName.trim(),
          roleLabel: alt!.relationship?.trim()
            ? `Delivery recipient (${alt!.relationship.trim()})`
            : 'Designated delivery recipient',
          phone: alt!.phone.trim(),
          phoneAuthorized: true,
          addressLine: booking.address.street,
          area: booking.address.area,
          city: booking.address.city,
          instructions: booking.address.instructions || undefined,
          isAlternateRecipient: true,
        }
      : {
          ...customerEndpoint,
          roleLabel: 'Delivery recipient (Customer)',
          isAlternateRecipient: false,
        };

    return {
      pickupContact: {
        ...providerEndpoint,
        roleLabel: `Pickup contact (${provider.name})`,
      },
      deliveryContact: returnRecipient,
    };
  }

  async syncFromBackend(bookingId: string): Promise<void> {
    if (typeof window === 'undefined') return;
    this.setBookingLoading(bookingId, true);
    this.setBookingError(bookingId, null);
    try {
      const response = await firstValueFrom(
        this.http.get<{
          bookingId: string;
          legs?: Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>;
        }>(`/api/logistics/bookings/${bookingId}`),
      );
      if (response.legs && Object.keys(response.legs).length > 0) {
        this.legsByBooking.update((map) => ({
          ...map,
          [bookingId]: {
            ...(map[bookingId] ?? {}),
            ...response.legs,
          },
        }));
        this.persistToStorage();
      }
    } catch {
      // Offline / local preview fallback retains persisted simulated state without crashing
    } finally {
      this.setBookingLoading(bookingId, false);
    }
  }

  connectRealtimeUpdates(bookingId: string): () => void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return () => {
        this.realtimeConnectedByBooking.update((m) => ({...m, [bookingId]: false}));
      };
    }

    this.eventSources.get(bookingId)?.close();

    const source = new EventSource(`/api/logistics/bookings/${bookingId}/stream`);
    this.eventSources.set(bookingId, source);

    source.addEventListener('connected', () => {
      this.realtimeConnectedByBooking.update((m) => ({...m, [bookingId]: true}));
    });

    source.addEventListener('dispatch_update', (evt) => {
      try {
        const leg = JSON.parse((evt as MessageEvent<string>).data) as LogisticsDispatchLeg;
        this.upsertLeg(bookingId, leg);
      } catch {
        // Ignore malformed SSE frame
      }
    });

    source.onerror = () => {
      this.realtimeConnectedByBooking.update((m) => ({...m, [bookingId]: false}));
    };

    return () => {
      source.close();
      if (this.eventSources.get(bookingId) === source) {
        this.eventSources.delete(bookingId);
      }
      this.realtimeConnectedByBooking.update((m) => ({...m, [bookingId]: false}));
    };
  }

  async requestDispatch(
    booking: Booking,
    provider: ProviderBrand,
    legType: LogisticsLegType,
  ): Promise<{ok: boolean; error?: string; leg?: LogisticsDispatchLeg}> {
    const existing = this.getLeg(booking.id, legType);
    const guard = this.canRequestDispatch(booking, legType, existing);
    if (!guard.allowed) {
      this.setBookingError(booking.id, guard.reason ?? 'Dispatch cannot be created right now.');
      return {ok: false, error: guard.reason};
    }

    const contacts = this.buildContactsForLeg(booking, provider, legType);
    const payload: LogisticsCreateDispatchInput = {
      bookingId: booking.id,
      bookingReference: booking.reference,
      serviceName: booking.serviceName,
      priority: booking.bookingMode === 'instant' ? 'priority' : 'standard',
      legType,
      scheduledWindowLabel:
        legType === 'customer_to_provider'
          ? `${booking.scheduledDate} · ${booking.scheduledSlot}`
          : 'Return after service completion',
      pickupContact: contacts.pickupContact,
      deliveryContact: contacts.deliveryContact,
    };

    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);

    try {
      const res = await firstValueFrom(
        this.http.post<{leg: LogisticsDispatchLeg}>('/api/logistics/dispatches', payload),
      );
      this.upsertLeg(booking.id, res.leg);
      this.store.pushLogisticsNotification(
        legType === 'customer_to_provider'
          ? 'Pickup dispatch requested'
          : 'Return delivery dispatch requested',
        `Finding a rider for ${booking.reference} (${contacts.pickupContact.area} → ${contacts.deliveryContact.area}).`,
        `/bookings/${booking.id}`,
      );
      return {ok: true, leg: res.leg};
    } catch (err: unknown) {
      const httpErr = err as {status?: number; error?: {error?: string}};
      if (httpErr?.status === 409) {
        const msg = httpErr.error?.error ?? 'An active dispatch already exists for this leg.';
        this.setBookingError(booking.id, msg);
        return {ok: false, error: msg};
      }
      // Deterministic client fallback if backend server route is unreachable
      const fallbackLeg = this.createLocalSimulatedLeg(payload);
      this.upsertLeg(booking.id, fallbackLeg);
      return {ok: true, leg: fallbackLeg};
    } finally {
      this.setBookingLoading(booking.id, false);
    }
  }

  async simulateDispatchEvent(
    booking: Booking,
    legType: LogisticsLegType,
    event: LogisticsDispatchEventType,
    options?: {liveLocationSupported?: boolean; failureReason?: string},
  ): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) {
      this.setBookingError(booking.id, 'Request dispatch first before receiving rider updates.');
      return;
    }

    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);

    try {
      const res = await firstValueFrom(
        this.http.post<{leg: LogisticsDispatchLeg}>(
          `/api/logistics/dispatches/${leg.dispatchId}/events`,
          {
            bookingId: booking.id,
            legType,
            dispatchId: leg.dispatchId,
            event,
            liveLocationSupported: options?.liveLocationSupported,
            failureReason: options?.failureReason,
            legSnapshot: leg,
          },
        ),
      );
      this.upsertLeg(booking.id, res.leg);
      this.notifyForEvent(booking, res.leg, event);
    } catch {
      const updated = this.applyLocalSimulatedEvent(leg, event, options);
      this.upsertLeg(booking.id, updated);
      this.notifyForEvent(booking, updated, event);
    } finally {
      this.setBookingLoading(booking.id, false);
    }
  }

  refreshLegContactsFromBooking(booking: Booking, provider: ProviderBrand): void {
    const leg2 = this.getLeg(booking.id, 'provider_to_customer');
    if (!leg2 || this.isLegDispatchActive(leg2)) {
      return;
    }
    const updatedContacts = this.buildContactsForLeg(booking, provider, 'provider_to_customer');
    this.upsertLeg(booking.id, {
      ...leg2,
      pickupContact: updatedContacts.pickupContact,
      deliveryContact: updatedContacts.deliveryContact,
    });
  }

  getNextLogicalSimulatedEvent(leg: LogisticsDispatchLeg): LogisticsDispatchEventType | null {
    switch (leg.state) {
      case 'dispatch_requested':
      case 'finding_rider':
        return 'rider_assigned';
      case 'rider_assigned':
        return leg.lastEvent === 'rider_assigned'
          ? 'rider_accepted'
          : 'rider_heading_to_pickup';
      case 'rider_on_the_way':
      case 'rider_arriving':
        return 'rider_arrived';
      case 'rider_arrived':
        return 'pickup_confirmed';
      case 'items_collected':
        return 'in_transit';
      case 'items_in_transit':
        return 'delivered';
      default:
        return null;
    }
  }

  getCustomerStateLabel(state: CustomerLogisticsState): string {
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

  private upsertLeg(bookingId: string, leg: LogisticsDispatchLeg): void {
    this.legsByBooking.update((map) => ({
      ...map,
      [bookingId]: {
        ...(map[bookingId] ?? {}),
        [leg.legType]: leg,
      },
    }));
    this.persistToStorage();
  }

  private setBookingLoading(bookingId: string, loading: boolean): void {
    this.loadingBookingIds.update((m) => ({...m, [bookingId]: loading}));
  }

  private setBookingError(bookingId: string, error: string | null): void {
    this.errorByBooking.update((m) => ({...m, [bookingId]: error}));
  }

  private notifyForEvent(
    booking: Booking,
    leg: LogisticsDispatchLeg,
    event: LogisticsDispatchEventType,
  ): void {
    const route = `/bookings/${booking.id}`;
    switch (event) {
      case 'rider_assigned':
        this.store.pushLogisticsNotification(
          'Rider assigned to your pickup',
          `${leg.rider?.name ?? 'A verified rider'} (${leg.rider?.vehicleType ?? 'Dispatch'}) confirmed for ${booking.reference}.`,
          route,
        );
        break;
      case 'rider_heading_to_pickup':
        this.store.pushLogisticsNotification(
          'Rider is on the way',
          `${leg.rider?.name ?? 'Your rider'} is heading to ${leg.pickupContact.addressLine}.`,
          route,
        );
        break;
      case 'rider_arrived':
        this.store.pushLogisticsNotification(
          'Rider arrived at pickup',
          `${leg.rider?.name ?? 'Your rider'} is waiting at ${leg.pickupContact.area}.`,
          route,
        );
        break;
      case 'pickup_confirmed':
        this.store.pushLogisticsNotification(
          'Items collected by rider',
          `${booking.serviceName} items collected from ${leg.pickupContact.name}.`,
          route,
        );
        break;
      case 'delivered':
        this.store.pushLogisticsNotification(
          leg.legType === 'customer_to_provider'
            ? 'Items delivered to provider'
            : 'Return items delivered',
          `Handed over to ${leg.deliveryContact.name} at ${leg.deliveryContact.area}.`,
          route,
        );
        break;
      case 'rider_reassigned':
        this.store.pushLogisticsNotification(
          'Rider reassigned · Finding replacement',
          `Your logistics partner is confirming another rider for ${booking.reference}.`,
          route,
        );
        break;
      case 'dispatch_failed':
        this.store.pushLogisticsNotification(
          'Dispatch update: Rider assignment failed',
          leg.failureReason || `Could not confirm a rider for ${booking.reference}. You can retry dispatch.`,
          route,
        );
        break;
      default:
        break;
    }
  }

  private buildScheduledPreviewLeg(
    booking: Booking,
    provider: ProviderBrand,
    legType: LogisticsLegType,
  ): LogisticsDispatchLeg {
    const contacts = this.buildContactsForLeg(booking, provider, legType);
    const isReturn = legType === 'provider_to_customer';
    return {
      id: `preview-${booking.id}-${legType}`,
      dispatchId: null,
      bookingId: booking.id,
      bookingReference: booking.reference,
      legType,
      legTitle: isReturn ? 'Leg 2 · Return delivery' : 'Leg 1 · Pickup to provider',
      legSubtitle: isReturn ? 'Provider to Customer' : 'Customer to Provider',
      state: 'pickup_scheduled',
      lastEvent: null,
      isSimulated: true,
      scheduledWindowLabel: `${booking.scheduledDate} · ${booking.scheduledSlot}`,
      pickupContact: contacts.pickupContact,
      deliveryContact: contacts.deliveryContact,
      rider: null,
      liveLocationSupported: false,
      timeline: [],
      createdAt: booking.createdAt,
      updatedAt: booking.createdAt,
    };
  }

  private createLocalSimulatedLeg(input: LogisticsCreateDispatchInput): LogisticsDispatchLeg {
    const dispatchId = `DSP-${input.legType === 'customer_to_provider' ? 'L1' : 'L2'}-${Math.floor(
      10000 + Math.random() * 89999,
    )}`;
    const ts = new Date().toLocaleTimeString('en-NG', {hour: '2-digit', minute: '2-digit'});
    const isReturn = input.legType === 'provider_to_customer';
    return {
      id: `leg-${input.legType}-${Date.now()}`,
      dispatchId,
      bookingId: input.bookingId,
      bookingReference: input.bookingReference,
      legType: input.legType,
      legTitle: isReturn ? 'Leg 2 · Return delivery' : 'Leg 1 · Pickup to provider',
      legSubtitle: isReturn ? 'Provider to Customer' : 'Customer to Provider',
      state: 'finding_rider',
      lastEvent: 'dispatch_requested',
      isSimulated: true,
      scheduledWindowLabel: input.scheduledWindowLabel,
      pickupContact: input.pickupContact,
      deliveryContact: input.deliveryContact,
      rider: null,
      liveLocationSupported: false,
      timeline: [
        {
          id: `evt-req-${Date.now()}`,
          event: 'dispatch_requested',
          state: 'finding_rider',
          label: 'Dispatch requested · Finding a rider',
          detail: `Submitted pickup (${input.pickupContact.name}) and delivery (${input.deliveryContact.name}) contacts.`,
          timestamp: ts,
        },
      ],
      createdAt: ts,
      updatedAt: ts,
    };
  }

  private applyLocalSimulatedEvent(
    leg: LogisticsDispatchLeg,
    event: LogisticsDispatchEventType,
    options?: {liveLocationSupported?: boolean; failureReason?: string},
  ): LogisticsDispatchLeg {
    const ts = new Date().toLocaleTimeString('en-NG', {hour: '2-digit', minute: '2-digit'});
    const isReturn = leg.legType === 'provider_to_customer';
    let nextState: CustomerLogisticsState = leg.state;
    let nextRider: AssignedRiderInfo | null = leg.rider;
    let liveLocationSupported = leg.liveLocationSupported;
    let trackingArea = leg.trackingArea;
    let etaLabel = leg.etaLabel;
    let label = '';
    let detail = '';
    let isError = false;
    let failureReason = leg.failureReason;
    let cancellationReason = leg.cancellationReason;

    switch (event) {
      case 'dispatch_requested':
        nextState = 'finding_rider';
        nextRider = null;
        liveLocationSupported = false;
        trackingArea = undefined;
        etaLabel = undefined;
        label = 'Finding a rider';
        detail = 'Dispatch requested with logistics partner. Awaiting rider confirmation.';
        break;
      case 'rider_assigned': {
        const candidate =
          nextRider?.riderId === FALLBACK_SIMULATED_RIDERS[0].riderId
            ? FALLBACK_SIMULATED_RIDERS[1]
            : FALLBACK_SIMULATED_RIDERS[0];
        nextState = 'rider_assigned';
        nextRider = {...candidate};
        liveLocationSupported = false;
        trackingArea = undefined;
        etaLabel = candidate.etaLabel;
        label = 'Rider assigned';
        detail = `${candidate.name} (${candidate.vehicleType}) assigned by logistics provider.`;
        break;
      }
      case 'rider_accepted':
        nextRider = nextRider ?? {...FALLBACK_SIMULATED_RIDERS[0]};
        nextState = 'rider_assigned';
        etaLabel = nextRider.etaLabel ?? '12 mins';
        label = 'Rider accepted dispatch';
        detail = `${nextRider.name} accepted the job and is preparing to depart.`;
        break;
      case 'rider_heading_to_pickup':
        nextRider = nextRider ?? {...FALLBACK_SIMULATED_RIDERS[0]};
        nextState = 'rider_on_the_way';
        etaLabel = '9 mins to pickup';
        liveLocationSupported = options?.liveLocationSupported ?? true;
        trackingArea = liveLocationSupported
          ? {
              supported: true,
              corridorLabel: `${leg.pickupContact.area} dispatch corridor`,
              statusSummary: `${nextRider.name} is en route to ${leg.pickupContact.name}.`,
              progressPercent: 32,
              updatedAt: ts,
            }
          : undefined;
        label = 'Rider on the way';
        detail = `${nextRider.name} is heading to ${leg.pickupContact.addressLine}.`;
        break;
      case 'rider_arrived':
        nextRider = nextRider ?? {...FALLBACK_SIMULATED_RIDERS[0]};
        nextState = 'rider_arrived';
        etaLabel = 'Arrived at pickup';
        liveLocationSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
        trackingArea = liveLocationSupported
          ? {
              supported: true,
              corridorLabel: `${leg.pickupContact.area} pickup point`,
              statusSummary: `${nextRider.name} has arrived at ${leg.pickupContact.addressLine}.`,
              progressPercent: 52,
              updatedAt: ts,
            }
          : undefined;
        label = 'Rider arrived';
        detail = `${nextRider.name} arrived at ${leg.pickupContact.area}.`;
        break;
      case 'pickup_confirmed':
        nextState = 'items_collected';
        etaLabel = '18 mins to drop-off';
        liveLocationSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
        trackingArea = liveLocationSupported
          ? {
              supported: true,
              corridorLabel: `${leg.pickupContact.area} → ${leg.deliveryContact.area}`,
              statusSummary: `Items collected from ${leg.pickupContact.name}.`,
              progressPercent: 68,
              updatedAt: ts,
            }
          : undefined;
        label = 'Items collected';
        detail = `Pickup confirmed from ${leg.pickupContact.name}.`;
        break;
      case 'in_transit':
        nextState = 'items_in_transit';
        etaLabel = '8 mins to drop-off';
        liveLocationSupported = options?.liveLocationSupported ?? true;
        trackingArea = liveLocationSupported
          ? {
              supported: true,
              corridorLabel: `Approaching ${leg.deliveryContact.area}`,
              statusSummary: `Items in transit to ${leg.deliveryContact.name}.`,
              progressPercent: 86,
              updatedAt: ts,
            }
          : undefined;
        label = 'Items in transit';
        detail = `On the way to ${leg.deliveryContact.name}.`;
        break;
      case 'delivered':
        nextState = isReturn ? 'items_delivered_to_recipient' : 'items_delivered_to_provider';
        etaLabel = 'Delivered';
        liveLocationSupported = false;
        trackingArea = undefined;
        label = isReturn ? 'Items delivered to recipient' : 'Items delivered to provider';
        detail = `Received by ${leg.deliveryContact.name} at ${leg.deliveryContact.addressLine}.`;
        break;
      case 'rider_reassigned':
        nextState = 'finding_rider';
        nextRider = null;
        liveLocationSupported = false;
        trackingArea = undefined;
        etaLabel = undefined;
        label = 'Rider reassigned · Finding a rider';
        detail = 'Logistics partner is confirming a replacement rider.';
        break;
      case 'dispatch_failed':
        nextState = 'dispatch_failed';
        nextRider = null;
        liveLocationSupported = false;
        trackingArea = undefined;
        etaLabel = undefined;
        failureReason =
          options?.failureReason?.trim() ||
          'No available dispatch riders confirmed pickup within the dispatch window.';
        isError = true;
        label = 'Dispatch failed';
        detail = failureReason;
        break;
      case 'dispatch_cancelled':
        nextState = 'dispatch_cancelled';
        nextRider = null;
        liveLocationSupported = false;
        trackingArea = undefined;
        etaLabel = undefined;
        cancellationReason =
          options?.failureReason?.trim() || 'Dispatch cancelled prior to handover.';
        label = 'Dispatch cancelled';
        detail = cancellationReason;
        break;
    }

    const entry: LogisticsTimelineEntry = {
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      event,
      state: nextState,
      label,
      detail,
      timestamp: ts,
      isError,
    };

    return {
      ...leg,
      state: nextState,
      lastEvent: event,
      rider: nextRider,
      etaLabel,
      liveLocationSupported,
      trackingArea,
      failureReason,
      cancellationReason,
      updatedAt: ts,
      timeline: [...leg.timeline, entry],
    };
  }

  private restoreFromStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(LOGISTICS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<
        string,
        Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>
      >;
      if (parsed && typeof parsed === 'object') {
        this.legsByBooking.set(parsed);
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  private persistToStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(LOGISTICS_STORAGE_KEY, JSON.stringify(this.legsByBooking()));
    } catch {
      // Ignore storage quota errors
    }
  }
}
