import {inject, Injectable, signal} from '@angular/core';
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

  private readonly legsByBooking = signal<
    Record<string, Partial<Record<LogisticsLegType, LogisticsDispatchLeg>>>
  >({});

  readonly loadingBookingIds = signal<Record<string, boolean>>({});
  readonly errorByBooking = signal<Record<string, string | null>>({});
  readonly realtimeConnectedByBooking = signal<Record<string, boolean>>({});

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
    this.setBookingLoading(bookingId, false);
    this.setBookingError(bookingId, null);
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

    const contacts = this.buildContactsForLeg(booking, provider, legType);
    const agreedRiderFee =
      legType === 'customer_to_provider'
        ? booking.pickupFee > 0
          ? booking.pickupFee
          : 1000
        : booking.deliveryFee > 0
          ? booking.deliveryFee
          : 1000;
    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    const dispatchId = `DSP-${Math.floor(10000 + Math.random() * 89999)}`;
    const leg: LogisticsDispatchLeg = {
      ...(existing ?? this.buildScheduledPreviewLeg(booking, provider, legType)),
      dispatchId,
      state: 'finding_rider',
      lastEvent: 'dispatch_requested',
      pickupContact: contacts.pickupContact,
      deliveryContact: contacts.deliveryContact,
      payout: {
        agreedRiderFee,
        currency: 'NGN',
        payoutStatus: 'not_eligible',
        payoutProvider: 'Escrow Payout Gateway',
      },
      timeline: [
        ...(existing?.timeline ?? []),
        {
          id: `tl-${Date.now()}`,
          event: 'dispatch_requested',
          state: 'finding_rider',
          timestamp: now,
          label: 'Finding a rider',
          detail: `Dispatch ${dispatchId} requested for ${booking.reference}.`,
        },
      ],
      updatedAt: now,
    };

    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, leg);
    this.store.pushLogisticsNotification(
      legType === 'customer_to_provider' ? 'Finding a rider' : 'Finding a return rider',
      `Dispatch requested for ${booking.reference}.`,
      `/bookings/${booking.id}`,
    );
    return {ok: true, leg};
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
  ): Promise<void> {
    const leg = this.getLeg(booking.id, legType);
    if (!leg || !leg.dispatchId) return;

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    const nextState: CustomerLogisticsState = confirmed ? 'items_collected' : 'exception_review';
    const updated: LogisticsDispatchLeg = {
      ...leg,
      state: nextState,
      pickupVerification: {
        ...leg.pickupVerification,
        status: confirmed ? 'verified' : 'disputed',
        confirmedAt: confirmed ? now : undefined,
        confirmedByName: this.store.profile().fullName,
        disputeReason: confirmed ? undefined : disputeReason,
        riderLockedFromDeparture: !confirmed,
      },
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event: confirmed ? 'customer_pickup_verified' : 'customer_pickup_disputed',
          state: nextState,
          timestamp: now,
          label: confirmed ? 'Pickup confirmed' : 'Pickup disputed',
          detail: confirmed
            ? 'Customer confirmed items picked up.'
            : disputeReason || 'Customer reported items not picked up.',
          isError: !confirmed,
        },
      ],
      updatedAt: now,
    };

    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);

    if (confirmed) {
      this.store.syncBookingAfterPickupVerified(booking.id, now);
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

    const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    const deliveryRef = `DLV-${Math.floor(10000 + Math.random() * 89999)}`;
    const nextState: CustomerLogisticsState = confirmed
      ? legType === 'customer_to_provider'
        ? 'items_delivered_to_provider'
        : 'items_delivered_to_recipient'
      : 'exception_review';

    const updated: LogisticsDispatchLeg = {
      ...leg,
      state: nextState,
      deliveryVerification: {
        ...leg.deliveryVerification,
        status: confirmed ? 'verified' : 'disputed',
        confirmedAt: confirmed ? now : undefined,
        confirmedByName: actor.name,
        confirmedByRole: actor.role,
        deliveryReference: confirmed ? deliveryRef : undefined,
        disputeReason: confirmed ? undefined : disputeReason,
      },
      payout: {
        ...leg.payout,
        payoutStatus: confirmed ? 'eligible' : 'paused_dispute',
      },
      timeline: [
        ...leg.timeline,
        {
          id: `tl-${Date.now()}`,
          event: confirmed ? 'recipient_delivery_verified' : 'recipient_delivery_disputed',
          state: nextState,
          timestamp: now,
          label: confirmed ? 'Delivery confirmed' : 'Delivery disputed',
          detail: confirmed
            ? `Confirmed by ${actor.name} (${deliveryRef}).`
            : disputeReason || 'Recipient reported items not received. Payout paused.',
          isError: !confirmed,
        },
      ],
      updatedAt: now,
    };

    this.setBookingError(booking.id, null);
    this.upsertLeg(booking.id, updated);

    if (confirmed) {
      this.store.syncBookingAfterDeliveryVerified(booking.id, legType, now);
      await this.store.captureOrderPayment(booking.id, actor.role);
      this.store.pushLogisticsNotification(
        'Delivery confirmed',
        `Items confirmed received by ${actor.name} (${deliveryRef}).`,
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
    this.store.pushLogisticsNotification(
      'Rider payout released',
      `Confirmed ${this.store.formatNgn(updated.payout.agreedRiderFee)} payout (${txRef}).`,
      `/bookings/${booking.id}`,
    );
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
    this.store.pushLogisticsNotification(
      'Support override recorded',
      `Audit log updated by ${agentName} for ${booking.reference}.`,
      `/bookings/${booking.id}`,
    );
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
