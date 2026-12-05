import {HttpClient} from '@angular/common/http';
import {inject, Injectable, signal} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {
  BookingLogisticsRecord,
  CustomerLogisticsState,
  LogisticsContactEndpoint,
  LogisticsCreateDispatchInput,
  LogisticsDispatchEventType,
  LogisticsDispatchLeg,
  LogisticsLegType,
  SupportOverrideRequest,
  VerifyDeliveryRequest,
  VerifyPickupRequest,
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

    const alt = booking.deliveryRecipient;
    const hasAlternate = Boolean(alt?.fullName?.trim() && alt?.phone?.trim());
    const returnRecipient: LogisticsContactEndpoint = hasAlternate
      ? {
          name: alt!.fullName.trim(),
          roleLabel: 'Designated recipient',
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
      // Preserve locally persisted state if backend is restarting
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
        // Ignore malformed frame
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
      this.setBookingError(booking.id, guard.reason ?? 'Dispatch cannot be created.');
      return {ok: false, error: guard.reason};
    }

    const contacts = this.buildContactsForLeg(booking, provider, legType);
    const agreedRiderFee =
      legType === 'customer_to_provider'
        ? booking.pickupFee > 0
          ? booking.pickupFee
          : 1000
        : booking.deliveryFee > 0
          ? booking.deliveryFee
          : 1000;

    const payload: LogisticsCreateDispatchInput = {
      bookingId: booking.id,
      bookingReference: booking.reference,
      serviceName: booking.serviceName,
      priority: booking.bookingMode === 'instant' ? 'priority' : 'standard',
      legType,
      scheduledWindowLabel:
        legType === 'customer_to_provider'
          ? `${booking.scheduledDate} · ${booking.scheduledSlot}`
          : 'Return delivery',
      agreedRiderFee,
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
        legType === 'customer_to_provider' ? 'Finding a rider' : 'Finding a return rider',
        `Dispatch requested for ${booking.reference}.`,
        `/bookings/${booking.id}`,
      );
      return {ok: true, leg: res.leg};
    } catch (err: unknown) {
      const msg = this.extractHttpError(err, 'Could not request dispatch from backend.');
      this.setBookingError(booking.id, msg);
      return {ok: false, error: msg};
    } finally {
      this.setBookingLoading(booking.id, false);
    }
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
            distanceFromPickupKm: options?.distanceFromPickupKm,
            failureReason: options?.failureReason,
            legSnapshot: leg,
          },
        ),
      );
      this.upsertLeg(booking.id, res.leg);
      this.notifyForStateChange(booking, res.leg);
    } catch (err: unknown) {
      const msg = this.extractHttpError(err, 'Backend rejected this dispatch update.');
      this.setBookingError(booking.id, msg);
    } finally {
      this.setBookingLoading(booking.id, false);
    }
  }

  async verifyPickup(
    booking: Booking,
    legType: LogisticsLegType,
    confirmed: boolean,
    disputeReason?: string,
  ): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) return;

    const payload: VerifyPickupRequest & {legSnapshot: LogisticsDispatchLeg} = {
      bookingId: booking.id,
      legType,
      confirmed,
      actorName: this.store.profile().fullName,
      disputeReason,
      legSnapshot: leg,
    };

    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);

    try {
      const res = await firstValueFrom(
        this.http.post<{leg: LogisticsDispatchLeg}>(
          `/api/logistics/dispatches/${leg.dispatchId}/verify-pickup`,
          payload,
        ),
      );
      this.upsertLeg(booking.id, res.leg);
      if (confirmed && res.leg.pickupVerification.confirmedAt) {
        this.store.syncBookingAfterPickupVerified(
          booking.id,
          res.leg.pickupVerification.confirmedAt,
        );
        this.store.pushLogisticsNotification(
          'Pickup verified',
          `You confirmed items were picked up for ${booking.reference}.`,
          `/bookings/${booking.id}`,
        );
      } else {
        this.store.submitSupportTicket(
          `Pickup dispute · ${booking.reference}`,
          disputeReason || 'Customer reported items were not picked up.',
          booking.reference,
        );
        this.store.pushLogisticsNotification(
          'Pickup not confirmed',
          `Rider departure has been blocked and support has been notified for ${booking.reference}.`,
          `/bookings/${booking.id}`,
        );
      }
    } catch (err: unknown) {
      this.setBookingError(
        booking.id,
        this.extractHttpError(err, 'Unable to record pickup verification.'),
      );
    } finally {
      this.setBookingLoading(booking.id, false);
    }
  }

  async verifyDelivery(
    booking: Booking,
    legType: LogisticsLegType,
    confirmed: boolean,
    actor: {name: string; role: 'customer' | 'designated_recipient' | 'provider'},
    disputeReason?: string,
  ): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) return;

    const payload: VerifyDeliveryRequest & {legSnapshot: LogisticsDispatchLeg} = {
      bookingId: booking.id,
      legType,
      confirmed,
      actorName: actor.name,
      actorRole: actor.role,
      disputeReason,
      legSnapshot: leg,
    };

    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);

    try {
      const res = await firstValueFrom(
        this.http.post<{leg: LogisticsDispatchLeg}>(
          `/api/logistics/dispatches/${leg.dispatchId}/verify-delivery`,
          payload,
        ),
      );
      this.upsertLeg(booking.id, res.leg);
      if (confirmed && res.leg.deliveryVerification.confirmedAt) {
        this.store.syncBookingAfterDeliveryVerified(
          booking.id,
          legType,
          res.leg.deliveryVerification.confirmedAt,
        );
        await this.store.captureOrderPayment(booking.id, actor.role);
        this.store.pushLogisticsNotification(
          'Delivery confirmed',
          `Items confirmed received by ${actor.name} (${res.leg.deliveryVerification.deliveryReference ?? 'Verified'}).`,
          `/bookings/${booking.id}/track`,
        );
      } else {
        this.store.submitSupportTicket(
          `Delivery dispute · ${booking.reference}`,
          disputeReason || 'Recipient reported items were not received. Payout paused.',
          booking.reference,
        );
        this.store.pushLogisticsNotification(
          'Delivery disputed · Payout paused',
          `Rider payout is paused while support reviews ${booking.reference}.`,
          `/bookings/${booking.id}`,
        );
      }
    } catch (err: unknown) {
      this.setBookingError(
        booking.id,
        this.extractHttpError(err, 'Unable to record delivery confirmation.'),
      );
    } finally {
      this.setBookingLoading(booking.id, false);
    }
  }

  async releaseRiderPayout(booking: Booking, legType: LogisticsLegType): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) return;

    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);

    try {
      const res = await firstValueFrom(
        this.http.post<{leg: LogisticsDispatchLeg}>(
          `/api/logistics/dispatches/${leg.dispatchId}/release-payout`,
          {
            bookingId: booking.id,
            legType,
            legSnapshot: leg,
          },
        ),
      );
      this.upsertLeg(booking.id, res.leg);
      this.store.pushLogisticsNotification(
        'Rider payout released',
        `Backend confirmed ${this.store.formatNgn(res.leg.payout.agreedRiderFee)} payout (${res.leg.payout.transactionReference}).`,
        `/bookings/${booking.id}`,
      );
    } catch (err: unknown) {
      this.setBookingError(
        booking.id,
        this.extractHttpError(err, 'Payout release rejected by backend.'),
      );
    } finally {
      this.setBookingLoading(booking.id, false);
    }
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

    this.setBookingLoading(booking.id, true);
    this.setBookingError(booking.id, null);

    try {
      const res = await firstValueFrom(
        this.http.post<{leg: LogisticsDispatchLeg}>(
          `/api/logistics/dispatches/${leg.dispatchId}/support-override`,
          {
            bookingId: booking.id,
            legType,
            overrideType,
            agentName,
            reason,
            legSnapshot: leg,
          },
        ),
      );
      this.upsertLeg(booking.id, res.leg);
      this.store.pushLogisticsNotification(
        'Support override recorded',
        `Audit log updated by ${agentName} for ${booking.reference}.`,
        `/bookings/${booking.id}`,
      );
    } catch (err: unknown) {
      this.setBookingError(
        booking.id,
        this.extractHttpError(err, 'Support override rejected by backend.'),
      );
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

  async syncProviderIncomingDeliveries(): Promise<LogisticsDispatchLeg[]> {
    const localLegs: LogisticsDispatchLeg[] = [];
    for (const map of Object.values(this.legsByBooking())) {
      if (map.customer_to_provider) localLegs.push(map.customer_to_provider);
      if (map.provider_to_customer) localLegs.push(map.provider_to_customer);
    }
    if (typeof window === 'undefined') return localLegs;

    try {
      const res = await firstValueFrom(
        this.http.get<{deliveries: LogisticsDispatchLeg[]}>('/api/logistics/provider/incoming'),
      );
      if (res.deliveries?.length) {
        for (const d of res.deliveries) {
          this.upsertLeg(d.bookingId, d);
        }
        return res.deliveries;
      }
    } catch {
      // Fallback to local legs snapshot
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
    this.store.pushLogisticsNotification(
      'Confirmation reminder sent',
      `We notified you before asking ${this.store.getProvider(booking.providerId)?.name ?? 'the provider'} to confirm goods received for ${booking.reference}.`,
      `/bookings/${booking.id}/track`,
    );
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

  private extractHttpError(err: unknown, fallback: string): string {
    const httpErr = err as {error?: {error?: string}; message?: string};
    return httpErr?.error?.error || fallback;
  }

  private notifyForStateChange(booking: Booking, leg: LogisticsDispatchLeg): void {
    const route = `/bookings/${booking.id}/track`;
    switch (leg.state) {
      case 'rider_on_the_way':
        this.store.pushLogisticsNotification(
          leg.rider?.etaMinutes
            ? `Your rider will arrive in ${leg.rider.etaMinutes} minutes`
            : 'Your rider is on the way',
          leg.rider?.name
            ? `Rider: ${leg.rider.name}`
            : `Heading to ${leg.pickupContact.area}.`,
          route,
        );
        break;
      case 'awaiting_pickup_confirmation':
        this.store.pushLogisticsNotification(
          'Has the rider picked up your items?',
          `Rider ${leg.rider?.name ?? ''} arrived. Tap to confirm pickup.`,
          route,
        );
        break;
      case 'awaiting_delivery_confirmation':
        this.store.pushLogisticsNotification(
          'Has your order been delivered?',
          `Tap to confirm delivery for ${booking.reference}.`,
          route,
        );
        break;
      case 'exception_review':
        this.store.pushLogisticsNotification(
          'Order needs review',
          leg.activeException?.summary || `Support review opened for ${booking.reference}.`,
          `/bookings/${booking.id}`,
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
