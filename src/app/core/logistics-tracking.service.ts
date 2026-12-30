import {inject, Injectable, signal} from '@angular/core';
import {
  DispatchRiderInfo,
  GETCustomerTrackingBookingsBookingIdResponse,
  LogisticsQuoteOption,
} from './customer-api.models';
import {CustomerApiError, CustomerApiService, formatApiErrorMessage} from './customer-api.service';
import {
  BookingLogisticsRecord,
  CustomerLogisticsState,
  LogisticsContactEndpoint,
  LogisticsDispatchEventType,
  LogisticsDispatchLeg,
  LogisticsLegType,
  SupportOverrideRequest,
} from './logistics.models';
import {Booking, ProviderBrand} from './models';
import {VokkoStore} from './vokko-store';

const LOGISTICS_STORAGE_KEY = 'vokko_logistics_state_v2';

const TERMINAL_STATES: ReadonlySet<CustomerLogisticsState> = new Set([
  'pickup_scheduled',
  'items_delivered_to_provider',
  'items_delivered_to_recipient',
  'dispatch_failed',
  'dispatch_cancelled',
]);

@Injectable({providedIn: 'root'})
export class LogisticsTrackingService {
  private readonly store = inject(VokkoStore);
  private readonly api = inject(CustomerApiService);

  private readonly legsByBooking = signal<
    Record<string, Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>>
  >({});

  readonly loadingBookingIds = signal<Record<string, boolean>>({});
  readonly errorByBooking = signal<Record<string, string | null>>({});
  readonly realtimeConnectedByBooking = signal<Record<string, boolean>>({});
  readonly trackingByBooking = signal<Record<string, GETCustomerTrackingBookingsBookingIdResponse | null>>({});
  readonly quotesByBooking = signal<Record<string, LogisticsQuoteOption[]>>({});
  readonly riderDetailsByBooking = signal<Record<string, DispatchRiderInfo | null>>({});
  readonly allocationStatusByBooking = signal<Record<string, string | null>>({});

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
        reason: 'A dispatch is already active for this leg.',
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
          reason: 'Return delivery starts after pickup reaches the provider.',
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
          roleLabel: 'Pickup contact',
        },
        deliveryContact: {
          ...providerEndpoint,
          roleLabel: provider.name,
        },
      };
    }

    const returnAddr = booking.deliveryAddress ?? booking.address;
    const alt = booking.deliveryRecipient;
    const hasAlternate = Boolean(alt?.fullName?.trim() && alt?.phone?.trim());
    const returnRecipient: LogisticsContactEndpoint = hasAlternate
      ? {
          name: alt!.fullName.trim(),
          roleLabel: 'Designated recipient',
          phone: alt!.phone.trim(),
          phoneAuthorized: true,
          addressLine: returnAddr.formattedAddress || returnAddr.street,
          area: returnAddr.area,
          city: returnAddr.city,
          instructions: returnAddr.instructions || undefined,
          isAlternateRecipient: true,
        }
      : {
          ...customerEndpoint,
          addressLine: returnAddr.formattedAddress || returnAddr.street,
          area: returnAddr.area,
          city: returnAddr.city,
          instructions: returnAddr.instructions || undefined,
          roleLabel: 'Customer',
          isAlternateRecipient: false,
        };

    return {
      pickupContact: {
        ...providerEndpoint,
        roleLabel: provider.name,
      },
      deliveryContact: returnRecipient,
    };
  }

  async syncFromBackend(bookingId: string): Promise<GETCustomerTrackingBookingsBookingIdResponse | null> {
    const booking = this.store.getBooking(bookingId);
    const resolvedId = booking?.backendBookingId ?? bookingId;
    if (!resolvedId) return null;

    if (!this.api.hasLiveSession()) {
      this.setBookingLoading(bookingId, false);
      this.setBookingError(bookingId, null);
      return null;
    }

    this.setBookingLoading(bookingId, true);
    this.setBookingError(bookingId, null);
    try {
      const [trackRes, refreshedBooking] = await Promise.allSettled([
        this.api.trackBooking(resolvedId),
        this.store.refreshBookingFromBackend(resolvedId),
      ]);

      const latestBooking =
        refreshedBooking.status === 'fulfilled' && refreshedBooking.value
          ? refreshedBooking.value
          : booking;

      if (trackRes.status === 'fulfilled' && trackRes.value) {
        const tr = trackRes.value;
        this.trackingByBooking.update((m) => ({...m, [bookingId]: tr, [resolvedId]: tr}));
        if (tr.allocationStatus) {
          this.allocationStatusByBooking.update((m) => ({
            ...m,
            [bookingId]: tr.allocationStatus ?? null,
            [resolvedId]: tr.allocationStatus ?? null,
          }));
        }
        if (latestBooking) {
          this.applyTrackingToLeg(latestBooking, tr);
        }
        return tr;
      }

      if (trackRes.status === 'rejected') {
        const err = trackRes.reason;
        const isNotFound = err instanceof CustomerApiError && err.apiError.statusCode === 404;
        if (!isNotFound) {
          this.setBookingError(
            bookingId,
            formatApiErrorMessage(err, 'Unable to refresh live tracking status.'),
          );
        }
      }
      return null;
    } finally {
      this.setBookingLoading(bookingId, false);
    }
  }

  async loadQuotes(
    bookingId: string,
    leg: LogisticsLegType = 'customer_to_provider',
  ): Promise<{ok: boolean; quotes: LogisticsQuoteOption[]; error?: string}> {
    const booking = this.store.getBooking(bookingId);
    const resolvedId = booking?.backendBookingId ?? bookingId;
    if (!resolvedId || !this.api.hasLiveSession()) {
      return {ok: false, quotes: [], error: 'Sign in required to load logistics quotes.'};
    }
    try {
      const quotes = await this.api.requestLogisticsQuotes({bookingId: resolvedId, leg});
      const safe = Array.isArray(quotes) ? quotes : [];
      this.quotesByBooking.update((m) => ({...m, [bookingId]: safe, [resolvedId]: safe}));
      return {ok: true, quotes: safe};
    } catch (err: unknown) {
      return {
        ok: false,
        quotes: [],
        error: formatApiErrorMessage(err, 'Could not load logistics quotes.'),
      };
    }
  }

  async createBackendDispatch(
    booking: Booking,
    leg: LogisticsLegType,
    quoteId: string,
  ): Promise<{ok: boolean; error?: string}> {
    const resolvedId = booking.backendBookingId ?? booking.id;
    if (!resolvedId || !this.api.hasLiveSession()) {
      return {ok: false, error: 'Sign in required to dispatch a rider.'};
    }
    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);
    try {
      const allocIdemKey = `idem-alloc-${resolvedId}-${leg}`;
      const allocRes = await this.api.fundLogisticsAllocation({
        bookingId: resolvedId,
        leg,
        idempotencyKey: allocIdemKey,
        amountKobo:
          leg === 'customer_to_provider'
            ? booking.pickupFeeKobo ?? booking.deliveryFeeKobo
            : booking.returnFeeKobo ?? booking.deliveryFeeKobo,
      });
      const allocStatus =
        typeof allocRes['status'] === 'string'
          ? allocRes['status']
          : 'logistics_payment_successful';
      this.allocationStatusByBooking.update((m) => ({
        ...m,
        [booking.id]: allocStatus,
        [resolvedId]: allocStatus,
      }));

      const dispatchRes = await this.api.createLogisticsDispatch({
        bookingId: resolvedId,
        leg,
        quoteId,
      });
      if (dispatchRes.rider) {
        this.riderDetailsByBooking.update((m) => ({
          ...m,
          [booking.id]: dispatchRes.rider,
          [resolvedId]: dispatchRes.rider,
        }));
      }
      await this.syncFromBackend(booking.id);
      return {ok: true};
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(err, 'Could not create logistics dispatch.');
      this.setBookingError(booking.id, msg);
      return {ok: false, error: msg};
    } finally {
      this.setBookingLoading(booking.id, false);
    }
  }

  async cancelBackendDispatch(
    bookingId: string,
    dispatchId: string,
    reason: string,
  ): Promise<{ok: boolean; error?: string}> {
    if (!dispatchId || !this.api.hasLiveSession()) {
      return {ok: false, error: 'Active dispatch ID and sign-in are required.'};
    }
    this.setBookingLoading(bookingId, true);
    this.setBookingError(bookingId, null);
    try {
      await this.api.cancelLogisticsDispatch(dispatchId, {reason});
      await this.syncFromBackend(bookingId);
      return {ok: true};
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(err, 'Could not cancel dispatch.');
      this.setBookingError(bookingId, msg);
      return {ok: false, error: msg};
    } finally {
      this.setBookingLoading(bookingId, false);
    }
  }

  connectRealtimeUpdates(bookingId: string): () => void {
    this.realtimeConnectedByBooking.update((m) => ({...m, [bookingId]: false}));
    return () => {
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
      this.setBookingError(booking.id, guard.reason ?? 'Dispatch cannot be created.');
      return {ok: false, error: guard.reason};
    }

    if (!this.api.hasLiveSession()) {
      const msg = 'Please sign in to request a live pickup rider.';
      this.setBookingError(booking.id, msg);
      return {ok: false, error: msg};
    }

    const quoteRes = await this.loadQuotes(booking.id, legType);
    if (!quoteRes.ok || quoteRes.quotes.length === 0) {
      const msg =
        quoteRes.error ||
        'No pickup quotes are available from logistics partners right now.';
      this.setBookingError(booking.id, msg);
      return {ok: false, error: msg};
    }

    const createRes = await this.createBackendDispatch(
      booking,
      legType,
      quoteRes.quotes[0].quoteId,
    );
    if (!createRes.ok) {
      return {ok: false, error: createRes.error};
    }
    const updatedLeg = this.getLeg(booking.id, legType);
    return {ok: true, leg: updatedLeg};
  }

  private mapBackendStatusToLegState(
    rawStatus: string,
    legType: LogisticsLegType,
  ): CustomerLogisticsState {
    const s = String(rawStatus || '').toLowerCase();
    if (s.includes('fail') || s === 'error' || s === 'expired') return 'dispatch_failed';
    if (s.includes('cancel')) return 'dispatch_cancelled';
    if (s.includes('dispute') || s.includes('exception')) return 'exception_review';
    if (s.includes('delivered')) {
      return legType === 'provider_to_customer'
        ? 'items_delivered_to_recipient'
        : 'items_delivered_to_provider';
    }
    if (s.includes('awaiting_delivery')) return 'awaiting_delivery_confirmation';
    if (s.includes('transit')) return 'items_in_transit';
    if (s.includes('picked_up') || s.includes('collected')) return 'items_collected';
    if (s.includes('awaiting_pickup')) return 'awaiting_pickup_confirmation';
    if (s.includes('arrived')) return 'rider_arrived';
    if (s.includes('en_route') || s.includes('on_the_way') || s.includes('heading')) {
      return 'rider_on_the_way';
    }
    if (s.includes('assign') || s.includes('accepted')) return 'rider_assigned';
    if (s.includes('find') || s.includes('search') || s.includes('pending') || s.includes('request')) {
      return 'finding_rider';
    }
    return 'pickup_scheduled';
  }

  private applyTrackingToLeg(
    booking: Booking,
    tr: GETCustomerTrackingBookingsBookingIdResponse,
  ): void {
    const provider = this.store.getProvider(booking.providerId);
    if (!provider) return;
    const legType: LogisticsLegType =
      tr.leg === 'provider_to_customer' ? 'provider_to_customer' : 'customer_to_provider';
    const existing =
      this.getLeg(booking.id, legType) ??
      this.buildScheduledPreviewLeg(booking, provider, legType);
    const mappedState = this.mapBackendStatusToLegState(tr.status, legType);
    const hasCoords =
      Boolean(tr.riderLocation) &&
      typeof tr.riderLocation?.latitude === 'number' &&
      typeof tr.riderLocation?.longitude === 'number';
    const hasRiderName = Boolean(tr.riderName?.trim());
    const pickupDone =
      mappedState === 'items_collected' ||
      mappedState === 'items_in_transit' ||
      mappedState === 'items_delivered_to_provider' ||
      mappedState === 'items_delivered_to_recipient';
    const updated: LogisticsDispatchLeg = {
      ...existing,
      dispatchId: tr.dispatchReference || existing.dispatchId,
      state: mappedState,
      isSimulated: false,
      liveLocationSupported: hasCoords,
      rider: hasRiderName
        ? {
            riderId: tr.dispatchReference || 'assigned-rider',
            name: tr.riderName,
            phone: tr.callEnabled ? tr.callPhoneNumber ?? undefined : undefined,
            phoneAuthorized: tr.callEnabled,
            chatSupported: tr.chatEnabled,
          }
        : null,
      pickupVerification: pickupDone
        ? {
            ...existing.pickupVerification,
            status: 'verified',
            confirmedAt: tr.pickupConfirmedAt ?? existing.pickupVerification.confirmedAt,
            riderLockedFromDeparture: false,
          }
        : existing.pickupVerification,
      failureReason: tr.failureReason ?? existing.failureReason,
      updatedAt: tr.riderLocation?.updatedAt ?? new Date().toISOString(),
    };
    this.upsertLeg(booking.id, updated);
  }

  async simulateDispatchEvent(
    booking: Booking,
    legType: LogisticsLegType,
    event: LogisticsDispatchEventType,
    options?: {
      liveLocationSupported?: boolean;
      distanceFromPickupKm?: number;
      failureReason?: string;
    },
  ): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) {
      this.setBookingError(booking.id, 'Request dispatch first.');
      return;
    }

    const pickupVerified =
      leg.pickupVerification.status === 'verified' ||
      leg.pickupVerification.status === 'support_override';
    if (
      (event === 'in_transit' || event === 'arrived_at_destination' || event === 'delivered') &&
      !pickupVerified
    ) {
      this.setBookingError(
        booking.id,
        'Pickup has not been verified by the customer. Rider cannot leave with items before pickup confirmation.',
      );
      return;
    }

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    let nextState: CustomerLogisticsState = leg.state;
    let nextRider = leg.rider;
    const liveLocationSupported = options?.liveLocationSupported ?? leg.liveLocationSupported;
    let pickupVerification = {...leg.pickupVerification};
    let deliveryVerification = {...leg.deliveryVerification};
    let label = 'Dispatch updated';
    let detail = '';

    switch (event) {
      case 'rider_assigned':
      case 'rider_accepted':
        nextState = 'rider_assigned';
        nextRider = {
          riderId: leg.rider?.riderId ?? 'rider-01',
          name: leg.rider?.name ?? 'Assigned Rider',
          etaMinutes: liveLocationSupported ? 6 : undefined,
          phoneAuthorized: true,
          chatSupported: true,
        };
        label = 'Rider assigned';
        detail = `Rider ${nextRider.name} confirmed.`;
        break;
      case 'rider_heading_to_pickup':
        nextState = 'rider_on_the_way';
        nextRider = {
          ...(nextRider ?? {
            riderId: 'rider-01',
            name: 'Assigned Rider',
            phoneAuthorized: true,
            chatSupported: true,
          }),
          distanceFromPickupKm: liveLocationSupported ? (options?.distanceFromPickupKm ?? 1.8) : undefined,
          etaMinutes: liveLocationSupported ? 5 : undefined,
        };
        label = 'Your rider is on the way';
        detail = 'Heading to pickup location.';
        break;
      case 'rider_arrived':
      case 'pickup_requested':
        nextState = 'awaiting_pickup_confirmation';
        pickupVerification = {
          ...pickupVerification,
          status: 'pending',
          requestedAt: pickupVerification.requestedAt ?? now,
          riderLockedFromDeparture: true,
        };
        label = 'Pickup verification requested';
        detail = 'Waiting for customer confirmation before rider departs.';
        break;
      case 'in_transit':
        nextState = 'items_in_transit';
        label = 'In transit';
        detail = 'Items are on the way to destination.';
        break;
      case 'arrived_at_destination':
      case 'delivered':
        nextState = 'awaiting_delivery_confirmation';
        deliveryVerification = {
          ...deliveryVerification,
          status: 'pending',
          requestedAt: deliveryVerification.requestedAt ?? now,
        };
        label = 'Delivery verification requested';
        detail = 'Waiting for recipient confirmation.';
        break;
      case 'dispatch_failed':
        nextState = 'dispatch_failed';
        label = 'Dispatch failed';
        detail = options?.failureReason || 'Logistics dispatch failed.';
        break;
      case 'dispatch_cancelled':
        nextState = 'dispatch_cancelled';
        label = 'Dispatch cancelled';
        detail = options?.failureReason || 'Dispatch was cancelled.';
        break;
      default:
        break;
    }

    const updated: LogisticsDispatchLeg = {
      ...leg,
      state: nextState,
      lastEvent: event,
      rider: nextRider,
      liveLocationSupported,
      pickupVerification,
      deliveryVerification,
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event,
          state: nextState,
          timestamp: now,
          label,
          detail,
        },
      ],
      updatedAt: now,
    };
    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);
    this.notifyForStateChange(booking, updated);
  }

  async verifyPickup(
    booking: Booking,
    legType: LogisticsLegType,
    confirmed: boolean,
    disputeReason?: string,
    pin?: string,
  ): Promise<{ok: boolean; error?: string}> {
    const resolvedId = booking.backendBookingId ?? booking.id;
    if (confirmed) {
      if (!this.api.hasLiveSession()) {
        const msg = 'Please sign in to confirm pickup.';
        this.setBookingError(booking.id, msg);
        return {ok: false, error: msg};
      }
      this.setBookingLoading(booking.id, true);
      this.setBookingError(booking.id, null);
      try {
        await this.api.confirmLogisticsPickup(resolvedId, {
          pin: pin?.trim() || undefined,
          notes: disputeReason?.trim() || undefined,
        });
        await this.syncFromBackend(booking.id);
        return {ok: true};
      } catch (err: unknown) {
        const msg = formatApiErrorMessage(err, 'Could not confirm pickup with server.');
        this.setBookingError(booking.id, msg);
        return {ok: false, error: msg};
      } finally {
        this.setBookingLoading(booking.id, false);
      }
    }

    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) {
      return {ok: false, error: 'No active dispatch found.'};
    }

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    const nextState: CustomerLogisticsState = 'exception_review';
    const updated: LogisticsDispatchLeg = {
      ...leg,
      state: nextState,
      pickupVerification: {
        ...leg.pickupVerification,
        status: 'disputed',
        confirmedByName: this.store.profile().fullName,
        disputeReason,
        riderLockedFromDeparture: true,
      },
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event: 'customer_pickup_disputed',
          state: nextState,
          timestamp: now,
          label: 'Pickup disputed',
          detail: disputeReason || 'Customer reported items not picked up.',
          isError: true,
        },
      ],
      updatedAt: now,
    };

    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);
    void this.store.refreshNotifications();
    return {ok: true};
  }

  async verifyDelivery(
    booking: Booking,
    legType: LogisticsLegType,
    confirmed: boolean,
    actor: {name: string; role: 'customer' | 'designated_recipient' | 'provider'},
    disputeReason?: string,
  ): Promise<{ok: boolean; error?: string}> {
    if (confirmed) {
      if (!this.api.hasLiveSession()) {
        const msg = 'Please sign in to confirm delivery.';
        this.setBookingError(booking.id, msg);
        return {ok: false, error: msg};
      }
      this.setBookingLoading(booking.id, true);
      this.setBookingError(booking.id, null);
      try {
        const res = await this.store.confirmDeliveryWithBackend(booking.id, {
          notes: disputeReason?.trim() || undefined,
        });
        if (!res.ok) {
          this.setBookingError(booking.id, res.error ?? 'Could not confirm delivery with server.');
          return {ok: false, error: res.error};
        }
        await this.syncFromBackend(booking.id);
        return {ok: true};
      } finally {
        this.setBookingLoading(booking.id, false);
      }
    }

    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) {
      return {ok: false, error: 'No active dispatch found.'};
    }

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    const nextState: CustomerLogisticsState = 'exception_review';
    const updated: LogisticsDispatchLeg = {
      ...leg,
      state: nextState,
      deliveryVerification: {
        ...leg.deliveryVerification,
        status: 'disputed',
        confirmedByName: actor.name,
        confirmedByRole: actor.role,
        disputeReason,
      },
      payout: {
        ...leg.payout,
        payoutStatus: 'paused_dispute',
      },
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event: 'recipient_delivery_disputed',
          state: nextState,
          timestamp: now,
          label: 'Delivery disputed',
          detail: disputeReason || 'Recipient reported items not received. Payout paused.',
          isError: true,
        },
      ],
      updatedAt: now,
    };

    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);
    void this.store.refreshNotifications();
    return {ok: true};
  }

  async releaseRiderPayout(booking: Booking, legType: LogisticsLegType): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) return;

    const deliveryVerified =
      leg.deliveryVerification.status === 'verified' ||
      leg.deliveryVerification.status === 'support_override';
    if (!deliveryVerified) {
      this.setBookingError(
        booking.id,
        'Rider payout cannot be released before delivery verification is confirmed.',
      );
      return;
    }

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    const txRef = `PAY-${Math.floor(10000 + Math.random() * 89999)}`;
    const updated: LogisticsDispatchLeg = {
      ...leg,
      payout: {
        ...leg.payout,
        payoutStatus: 'released',
        processedAt: now,
        transactionReference: txRef,
      },
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event: 'payout_released',
          state: leg.state,
          timestamp: now,
          label: 'Rider payout released',
          detail: `${this.store.formatNgn(leg.payout.agreedRiderFee)} released (${txRef}).`,
        },
      ],
      updatedAt: now,
    };
    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);
    void this.store.refreshNotifications();
  }

  async submitSupportOverride(
    booking: Booking,
    legType: LogisticsLegType,
    overrideType: SupportOverrideRequest['overrideType'],
    agentName: string,
    reason: string,
  ): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) return;

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    let pickupVerification = {...leg.pickupVerification};
    let deliveryVerification = {...leg.deliveryVerification};
    let payout = {...leg.payout};
    let nextState = leg.state;
    let exceptionType: LogisticsDispatchLeg['activeException'] extends infer T
      ? T extends {type: infer E}
        ? E
        : never
      : never = 'pickup_not_happened';

    if (overrideType === 'pickup_override') {
      pickupVerification = {...pickupVerification, status: 'support_override', riderLockedFromDeparture: false};
      nextState = 'items_collected';
      exceptionType = 'pickup_non_response';
    } else if (overrideType === 'delivery_override') {
      deliveryVerification = {...deliveryVerification, status: 'support_override', confirmedAt: now};
      payout = {...payout, payoutStatus: 'eligible'};
      nextState = legType === 'customer_to_provider' ? 'items_delivered_to_provider' : 'items_delivered_to_recipient';
      exceptionType = 'delivery_non_response';
    } else {
      payout = {...payout, payoutStatus: 'eligible'};
      exceptionType = 'delivery_disputed';
    }

    const auditRecord = {
      id: `aud-${Date.now()}`,
      action: overrideType,
      actorName: agentName,
      actorRole: 'support_agent' as const,
      reason,
      exceptionType,
      supportTicketRef: `SUP-${Math.floor(10000 + Math.random() * 89999)}`,
      timestamp: now,
    };

    const updated: LogisticsDispatchLeg = {
      ...leg,
      state: nextState,
      pickupVerification,
      deliveryVerification,
      payout,
      auditTrail: [...leg.auditTrail, auditRecord],
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event: 'support_override',
          state: nextState,
          timestamp: now,
          label: 'Support override recorded',
          detail: `${agentName}: ${reason}`,
        },
      ],
      updatedAt: now,
    };
    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);
    void this.store.refreshNotifications();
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

  async syncProviderIncomingDeliveries(): Promise<LogisticsDispatchLeg[]> {
    const localLegs: LogisticsDispatchLeg[] = [];
    for (const map of Object.values(this.legsByBooking())) {
      if (map.customer_to_provider) localLegs.push(map.customer_to_provider);
      if (map.provider_to_customer) localLegs.push(map.provider_to_customer);
    }
    return localLegs;
  }

  async triggerCustomerTimeoutFallback(
    booking: Booking,
    legType: LogisticsLegType,
  ): Promise<void> {
    await this.simulateDispatchEvent(
      booking,
      legType,
      'customer_confirmation_timeout_fallback',
    );
    void this.store.refreshNotifications();
  }

  getNextLogicalSimulatedEvent(leg: LogisticsDispatchLeg): LogisticsDispatchEventType | null {
    switch (leg.state) {
      case 'dispatch_requested':
      case 'finding_rider':
        return 'rider_assigned';
      case 'rider_assigned':
        return 'rider_heading_to_pickup';
      case 'rider_on_the_way':
        return 'rider_arrived';
      case 'items_collected':
        return 'in_transit';
      case 'items_in_transit':
        return 'arrived_at_destination';
      default:
        return null;
    }
  }

  getSimpleCustomerHeadline(leg: LogisticsDispatchLeg): string {
    switch (leg.state) {
      case 'pickup_scheduled':
        return leg.legType === 'provider_to_customer'
          ? 'Return delivery ready when service finishes'
          : 'Pickup scheduled';
      case 'dispatch_requested':
      case 'finding_rider':
        return 'Finding a rider';
      case 'rider_assigned':
        return 'Your rider has been assigned';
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
        return 'Needs support review';
      case 'dispatch_failed':
        return 'Rider assignment failed';
      case 'dispatch_cancelled':
        return 'Dispatch cancelled';
    }
  }

  getCustomerStateLabel(state: CustomerLogisticsState): string {
    switch (state) {
      case 'pickup_scheduled':
        return 'Pickup scheduled';
      case 'dispatch_requested':
      case 'finding_rider':
        return 'Finding a rider';
      case 'rider_assigned':
        return 'Rider assigned';
      case 'rider_on_the_way':
        return 'Rider on the way';
      case 'rider_arrived':
        return 'Rider arrived';
      case 'awaiting_pickup_confirmation':
        return 'Confirm pickup';
      case 'items_collected':
        return 'Pickup verified';
      case 'items_in_transit':
        return 'In transit';
      case 'awaiting_delivery_confirmation':
        return 'Confirm delivery';
      case 'items_delivered_to_provider':
        return 'Delivered to provider';
      case 'items_delivered_to_recipient':
        return 'Delivered';
      case 'exception_review':
        return 'Support review';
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

  private notifyForStateChange(_booking: Booking, leg: LogisticsDispatchLeg): void {
    if (
      leg.state === 'rider_on_the_way' ||
      leg.state === 'awaiting_pickup_confirmation' ||
      leg.state === 'awaiting_delivery_confirmation' ||
      leg.state === 'exception_review'
    ) {
      void this.store.refreshNotifications();
    }
  }

  private buildScheduledPreviewLeg(
    booking: Booking,
    provider: ProviderBrand,
    legType: LogisticsLegType,
  ): LogisticsDispatchLeg {
    const contacts = this.buildContactsForLeg(booking, provider, legType);
    const isReturn = legType === 'provider_to_customer';
    const agreedFee =
      legType === 'customer_to_provider'
        ? booking.pickupFee || 1000
        : booking.deliveryFee || 1000;
    return {
      id: `preview-${booking.id}-${legType}`,
      dispatchId: null,
      bookingId: booking.id,
      bookingReference: booking.reference,
      legType,
      legTitle: isReturn ? 'Return delivery' : 'Pickup to provider',
      legSubtitle: isReturn ? 'Provider to Customer' : 'Customer to Provider',
      state: 'pickup_scheduled',
      lastEvent: null,
      isSimulated: true,
      scheduledWindowLabel: `${booking.scheduledDate} · ${booking.scheduledSlot}`,
      pickupContact: contacts.pickupContact,
      deliveryContact: contacts.deliveryContact,
      rider: null,
      liveLocationSupported: false,
      pickupVerification: {
        status: 'not_requested',
        riderLockedFromDeparture: true,
      },
      deliveryVerification: {
        status: 'not_requested',
      },
      payout: {
        agreedRiderFee: agreedFee,
        currency: 'NGN',
        payoutStatus: 'not_eligible',
        payoutProvider: 'Escrow Payout Gateway (Simulated)',
      },
      auditTrail: [],
      timeline: [],
      createdAt: booking.createdAt,
      updatedAt: booking.createdAt,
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
      // Ignore storage errors
    }
  }
}
