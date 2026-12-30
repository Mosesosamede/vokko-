import {computed, inject, Injectable, signal} from '@angular/core';
import {CustomerBookingRow} from './customer-api.models';
import {CustomerApiService, extractApiError, formatApiErrorMessage} from './customer-api.service';
import {
  Booking,
  BookingDraft,
  CustomerDisputeRecord,
  DeliveryRecipient,
  JobProgressStep,
  ProviderReview,
  SavedAddress,
  ServiceOffer,
  ServiceRequest,
} from './models';

export const BOOKING_DRAFT_STORAGE_KEY = 'vokko_booking_draft_v1';
export const ACTIVE_BOOKING_REF_STORAGE_KEY = 'vokko_active_booking_ref_v1';
export const DEFAULT_NO_SHOW_FEE = 0;

export function createEmptyDraft(addressId = ''): BookingDraft {
  return {
    categoryId: '',
    serviceId: '',
    bookingMode: 'book',
    selectedItemsByCategory: {},
    answers: {},
    additionalDetails: '',
    specialInstructions: '',
    photos: [],
    addressId,
    scheduledDate: new Date().toISOString().slice(0, 10),
    scheduledSlot: '10:00 AM',
    flexibleSchedule: false,
    budgetAmount: null,
  };
}

@Injectable({providedIn: 'root'})
export class BookingsStore {
  readonly customerApi = inject(CustomerApiService);

  readonly requests = signal<ServiceRequest[]>([]);
  readonly offers = signal<ServiceOffer[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly disputes = signal<CustomerDisputeRecord[]>([]);
  readonly myReviews = signal<ProviderReview[]>([]);
  readonly bookingDraft = signal<BookingDraft>(createEmptyDraft());
  readonly bookingsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly bookingsError = signal<string | null>(null);
  readonly activeBookingReference = signal<string>('');

  readonly openRequests = computed(() => this.requests().filter((r) => r.status === 'open'));

  readonly completedBookingsForRebook = computed(() =>
    this.bookings().filter((b) => b.status === 'completed'),
  );

  readonly activeBookings = computed(() =>
    this.bookings().filter(
      (b) =>
        b.status === 'upcoming' ||
        b.status === 'active' ||
        b.status === 'awaiting_confirmation',
    ),
  );

  readonly primaryActiveBooking = computed<Booking | undefined>(() => {
    const active = this.activeBookings();
    const ref = this.activeBookingReference();
    if (ref) {
      const matched = active.find((b) => b.reference === ref);
      if (matched) return matched;
    }
    return active[0];
  });

  readonly recentBookings = computed(() => this.bookings().slice(0, 4));

  restoreFromStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const rawDraft = localStorage.getItem(BOOKING_DRAFT_STORAGE_KEY);
      if (rawDraft) {
        const parsedDraft = JSON.parse(rawDraft) as Partial<BookingDraft> | null;
        if (parsedDraft && typeof parsedDraft === 'object') {
          const base = createEmptyDraft();
          this.bookingDraft.set({
            ...base,
            ...parsedDraft,
            selectedItemsByCategory:
              parsedDraft.selectedItemsByCategory &&
              typeof parsedDraft.selectedItemsByCategory === 'object'
                ? parsedDraft.selectedItemsByCategory
                : {},
            answers:
              parsedDraft.answers && typeof parsedDraft.answers === 'object'
                ? parsedDraft.answers
                : {},
            photos: Array.isArray(parsedDraft.photos) ? parsedDraft.photos : [],
          });
        }
      }
      const rawActiveBookingRef = localStorage.getItem(ACTIVE_BOOKING_REF_STORAGE_KEY);
      if (rawActiveBookingRef) {
        this.activeBookingReference.set(rawActiveBookingRef);
      }
    } catch {
      // Ignore storage errors
    }
  }

  persistToStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(BOOKING_DRAFT_STORAGE_KEY, JSON.stringify(this.bookingDraft()));
      if (this.activeBookingReference()) {
        localStorage.setItem(ACTIVE_BOOKING_REF_STORAGE_KEY, this.activeBookingReference());
      } else {
        localStorage.removeItem(ACTIVE_BOOKING_REF_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  reset(): void {
    this.requests.set([]);
    this.offers.set([]);
    this.bookings.set([]);
    this.disputes.set([]);
    this.myReviews.set([]);
    this.activeBookingReference.set('');
    this.bookingsStatus.set('idle');
    this.bookingsError.set(null);
    this.bookingDraft.set(createEmptyDraft());
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
        localStorage.removeItem(ACTIVE_BOOKING_REF_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  getRequest(id: string): ServiceRequest | undefined {
    return this.requests().find((r) => r.id === id);
  }

  getOffersForRequest(requestId: string): ServiceOffer[] {
    return this.offers().filter((o) => o.requestId === requestId);
  }

  getOffer(offerId: string): ServiceOffer | undefined {
    return this.offers().find((o) => o.id === offerId);
  }

  getBooking(bookingId: string): Booking | undefined {
    return this.bookings().find((b) => b.id === bookingId);
  }

  getBackendCheckoutTotal(booking: Booking): number | null {
    if (typeof booking.totalReservedKobo === 'number' && booking.totalReservedKobo > 0) {
      return Math.round(booking.totalReservedKobo / 100);
    }
    return null;
  }

  getBookingTotal(booking: Booking): number {
    const serverTotal = this.getBackendCheckoutTotal(booking);
    if (serverTotal !== null) return serverTotal;
    if (booking.agreedPrice > 0) {
      return (
        booking.agreedPrice +
        (booking.deliveryFeeKobo
          ? Math.round(booking.deliveryFeeKobo / 100)
          : (booking.pickupFee ?? 0) + (booking.deliveryFee ?? 0)) +
        (booking.platformFeeKobo
          ? Math.round(booking.platformFeeKobo / 100)
          : (booking.platformFee ?? 0)) +
        (booking.noShowFeeApplied ?? 0)
      );
    }
    return 0;
  }

  isOfferExpired(offer: Pick<ServiceOffer, 'status' | 'expiresAt'>): boolean {
    if (offer.status === 'expired') return true;
    if (!offer.expiresAt) return false;
    const ms = Date.parse(offer.expiresAt);
    return Number.isFinite(ms) && ms <= Date.now();
  }

  todayIsoDate(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  to24HourTime(slot: string): string {
    const trimmed = slot.trim();
    if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return '10:00';
    let hour = Number(match[1]);
    const min = match[2];
    const period = match[3].toUpperCase();
    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${min}`;
  }

  mapOrderStatus(status?: string): ServiceRequest['status'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'booked' || s === 'accepted' || s === 'confirmed') return 'accepted';
    if (s === 'cancelled' || s === 'canceled') return 'cancelled';
    return 'open';
  }

  mapBookingStatus(status?: string): Booking['status'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'completed' || s === 'delivered' || s === 'items_delivered_to_recipient') {
      return 'completed';
    }
    if (s === 'cancelled' || s === 'canceled') return 'cancelled';
    if (
      s === 'awaiting_confirmation' ||
      s === 'awaiting_delivery_confirmation' ||
      s === 'awaiting_customer_confirmation' ||
      s === 'service_completed' ||
      s === 'ready_for_return'
    ) {
      return 'awaiting_confirmation';
    }
    if (
      s === 'in_progress' ||
      s === 'service_in_progress' ||
      s === 'items_received' ||
      s === 'return_in_progress' ||
      s === 'return_dispatched' ||
      s === 'active' ||
      s === 'started'
    ) {
      return 'active';
    }
    return 'upcoming';
  }

  mapPaymentStatus(status?: string): Booking['paymentStatus'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'paid' || s === 'captured' || s === 'settled') return 'paid';
    if (s === 'reserved' || s === 'authorized') return 'reserved';
    if (s === 'refunded' || s === 'released') return 'refunded';
    if (s === 'failed') return 'failed';
    return 'pending';
  }

  syncActiveBookingReference(list: Booking[]): void {
    const active = list.find(
      (b) =>
        b.status === 'upcoming' ||
        b.status === 'active' ||
        b.status === 'awaiting_confirmation',
    );
    const currentRef = this.activeBookingReference();
    if (currentRef && list.some((b) => b.reference === currentRef)) {
      return;
    }
    this.activeBookingReference.set(active?.reference ?? '');
  }

  private formatBackendStepTime(raw?: unknown): string | undefined {
    if (typeof raw !== 'string' || !raw.trim()) return undefined;
    const ms = Date.parse(raw);
    if (!Number.isFinite(ms)) return raw;
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private findHistoryTimestamp(
    history: Record<string, unknown>[],
    keywords: string[],
  ): string | undefined {
    for (const row of history) {
      const text =
        `${row['status'] ?? ''} ${row['to_status'] ?? ''} ${row['event'] ?? ''} ${row['action'] ?? ''} ${row['step'] ?? ''}`.toLowerCase();
      if (keywords.some((kw) => text.includes(kw))) {
        return this.formatBackendStepTime(
          row['created_at'] ?? row['timestamp'] ?? row['updated_at'],
        );
      }
    }
    return undefined;
  }

  buildBackendProgressSteps(
    rawStatus: string,
    history: Record<string, unknown>[],
    dispatches: Record<string, unknown>[],
    pickupConfirmedAt?: string,
    serviceCompletedAt?: string,
    deliveryConfirmedAt?: string,
    createdAt?: string,
  ): JobProgressStep[] {
    const s = rawStatus.toLowerCase();
    const historyMatches = (keywords: string[]): boolean =>
      history.some((row) => {
        const text =
          `${row['status'] ?? ''} ${row['to_status'] ?? ''} ${row['event'] ?? ''} ${row['action'] ?? ''} ${row['step'] ?? ''}`.toLowerCase();
        return keywords.some((kw) => text.includes(kw));
      });
    const pickupDispatchDone = dispatches.some((d) => {
      const leg = String(d['leg'] ?? '').toLowerCase();
      const dStatus = String(d['status'] ?? '').toLowerCase();
      return (
        (!leg || leg === 'customer_to_provider') &&
        (dStatus === 'delivered' ||
          dStatus === 'items_delivered_to_provider' ||
          dStatus === 'completed')
      );
    });
    const returnDispatchActive = dispatches.some(
      (d) => String(d['leg'] ?? '').toLowerCase() === 'provider_to_customer',
    );

    const isCompleted =
      s === 'completed' || s === 'delivered' || s === 'items_delivered_to_recipient';
    const isReturnInProgress =
      isCompleted ||
      s === 'return_in_progress' ||
      s === 'return_dispatched' ||
      s === 'awaiting_delivery_confirmation' ||
      (returnDispatchActive && s !== 'cancelled');
    const isReadyForReturn =
      isReturnInProgress || s === 'ready_for_return' || historyMatches(['ready_for_return']);
    const isServiceCompleted =
      isReadyForReturn ||
      s === 'service_completed' ||
      s === 'awaiting_confirmation' ||
      historyMatches(['service_completed']);
    const isInProgress =
      isServiceCompleted ||
      s === 'in_progress' ||
      s === 'service_in_progress' ||
      s === 'active' ||
      s === 'started' ||
      historyMatches(['in_progress', 'service_in_progress', 'start_work']);
    const isItemsReceived =
      isInProgress ||
      s === 'items_received' ||
      pickupDispatchDone ||
      Boolean(pickupConfirmedAt) ||
      historyMatches(['items_received', 'picked_up', 'received']);
    const isAccepted =
      s !== 'cancelled' && (s !== 'pending' || historyMatches(['accept', 'confirm']) || true);

    return [
      {
        key: 'confirmed',
        label: 'Booking accepted',
        completed: isAccepted && s !== 'cancelled',
        timestamp:
          this.findHistoryTimestamp(history, ['accept', 'confirm']) ??
          this.formatBackendStepTime(createdAt),
      },
      {
        key: 'items_received',
        label: 'Items received',
        completed: isItemsReceived,
        timestamp:
          this.findHistoryTimestamp(history, [
            'items_received',
            'received',
            'delivered_to_provider',
          ]) ?? this.formatBackendStepTime(pickupConfirmedAt),
      },
      {
        key: 'in_progress',
        label: 'Service in progress',
        completed: isInProgress,
        timestamp: this.findHistoryTimestamp(history, ['in_progress', 'service_in_progress', 'start']),
      },
      {
        key: 'service_completed',
        label: 'Service completed',
        completed: isServiceCompleted,
        timestamp:
          this.findHistoryTimestamp(history, ['service_completed']) ??
          this.formatBackendStepTime(serviceCompletedAt),
      },
      {
        key: 'ready_for_return',
        label: 'Ready for return delivery',
        completed: isReadyForReturn,
        timestamp: this.findHistoryTimestamp(history, ['ready_for_return', 'return']),
      },
      {
        key: 'completed',
        label: 'Delivered & completed',
        completed: isCompleted,
        timestamp:
          this.findHistoryTimestamp(history, ['completed', 'confirm_delivery', 'delivered']) ??
          this.formatBackendStepTime(deliveryConfirmedAt),
      },
    ];
  }

  mapBackendBookingToModel(bk: CustomerBookingRow, fallbackAddr?: SavedAddress): Booking {
    const agreedKobo = typeof bk.agreed_price_kobo === 'number' ? bk.agreed_price_kobo : undefined;
    const platformKobo =
      typeof bk.platform_fee_kobo === 'number' ? bk.platform_fee_kobo : undefined;
    const deliveryKobo =
      typeof bk.delivery_fee_kobo === 'number' ? bk.delivery_fee_kobo : undefined;
    const pickupKobo = typeof bk.pickup_fee_kobo === 'number' ? bk.pickup_fee_kobo : undefined;
    const returnKobo = typeof bk.return_fee_kobo === 'number' ? bk.return_fee_kobo : undefined;
    const totalReservedKobo =
      typeof bk.total_reserved_kobo === 'number' ? bk.total_reserved_kobo : undefined;
    const agreed = agreedKobo !== undefined ? Math.round(agreedKobo / 100) : 0;
    const platformFee = platformKobo !== undefined ? Math.round(platformKobo / 100) : 0;
    const pickupFee = pickupKobo !== undefined ? Math.round(pickupKobo / 100) : 0;
    const deliveryFee = returnKobo !== undefined ? Math.round(returnKobo / 100) : 0;
    const hasBackendCoords =
      typeof bk.latitude === 'number' &&
      Number.isFinite(bk.latitude) &&
      typeof bk.longitude === 'number' &&
      Number.isFinite(bk.longitude);
    const hasBranchCoords =
      typeof bk.branch_latitude === 'number' &&
      Number.isFinite(bk.branch_latitude) &&
      typeof bk.branch_longitude === 'number' &&
      Number.isFinite(bk.branch_longitude);
    const existing = this.bookings().find(
      (item) => item.id === bk.id || item.backendBookingId === bk.id,
    );
    const baseAddr: SavedAddress = fallbackAddr ??
      existing?.address ?? {
        id: 'addr-order',
        label: 'Other',
        street: String(bk.formatted_address ?? 'Service location'),
        area: '',
        city: '',
        instructions: '',
        isDefault: false,
      };
    const statusStr = String(bk.status ?? '');
    const requiresPickup = Boolean(bk.requires_pickup || bk.requires_return_delivery);
    const historyRows = Array.isArray(bk.history) ? bk.history : [];
    const dispatchRows = Array.isArray(bk.dispatches) ? bk.dispatches : [];
    const reviewedFromStore = this.myReviews().some(
      (r) =>
        r.bookingId === bk.id ||
        (existing?.backendBookingId && r.bookingId === existing.backendBookingId),
    );
    const serviceCompletedAt =
      typeof bk['service_completed_at'] === 'string'
        ? String(bk['service_completed_at'])
        : existing?.serviceCompletedAt;
    const deliveryConfirmedAt =
      typeof bk['delivery_confirmed_at'] === 'string'
        ? String(bk['delivery_confirmed_at'])
        : typeof bk['completed_at'] === 'string'
          ? String(bk['completed_at'])
          : existing?.deliveryConfirmedAt;
    const payoutHoldUntil =
      typeof bk['payout_hold_until'] === 'string'
        ? String(bk['payout_hold_until'])
        : existing?.payoutHoldUntil;

    return {
      id: bk.id,
      backendBookingId: bk.id,
      backendOrderId: bk.order_id,
      reference: String(bk.booking_reference || existing?.reference || bk.id),
      requestId: String(bk.order_id ?? existing?.requestId ?? ''),
      offerId: existing?.offerId ?? '',
      serviceId: String(bk.items?.[0]?.['product_id'] || existing?.serviceId || ''),
      serviceName: String(bk.items?.[0]?.['product_name'] || existing?.serviceName || 'Booking'),
      categoryId: existing?.categoryId ?? '',
      bookingMode: existing?.bookingMode ?? 'book',
      providerId: String(bk.provider_id || existing?.providerId || ''),
      branchName: typeof bk.branch_name === 'string' ? bk.branch_name : existing?.branchName,
      branchAddress:
        typeof bk.branch_address === 'string' ? bk.branch_address : existing?.branchAddress,
      branchLatitude: hasBranchCoords ? Number(bk.branch_latitude) : existing?.branchLatitude,
      branchLongitude: hasBranchCoords ? Number(bk.branch_longitude) : existing?.branchLongitude,
      pickupConfirmedAt:
        typeof bk.pickup_confirmed_at === 'string'
          ? bk.pickup_confirmed_at
          : existing?.pickupConfirmedAt,
      serviceCompletedAt,
      deliveryConfirmedAt,
      payoutHoldUntil,
      deliveryTransactionRef: existing?.deliveryTransactionRef,
      allocationStatus:
        typeof bk.allocation_status === 'string'
          ? bk.allocation_status
          : existing?.allocationStatus,
      address: {
        ...baseAddr,
        formattedAddress: bk.formatted_address ?? baseAddr.formattedAddress,
        street: String(bk.formatted_address ?? baseAddr.street),
        latitude: hasBackendCoords ? Number(bk.latitude) : baseAddr.latitude,
        longitude: hasBackendCoords ? Number(bk.longitude) : baseAddr.longitude,
      },
      deliveryAddress: existing?.deliveryAddress,
      deliveryRecipient: existing?.deliveryRecipient,
      fulfilmentMode: requiresPickup ? 'pickup_delivery' : 'self_dropoff',
      scheduledDate: String(bk.scheduled_date ?? ''),
      scheduledSlot: String(bk.scheduled_time ?? ''),
      agreedPrice: agreed,
      agreedPriceKobo: agreedKobo,
      platformFeeKobo: platformKobo,
      deliveryFeeKobo: deliveryKobo,
      pickupFeeKobo: pickupKobo,
      returnFeeKobo: returnKobo,
      totalReservedKobo,
      pickupDeliveryIncluded: requiresPickup,
      pickupFee,
      deliveryFee,
      platformFee,
      noShowFee: existing?.noShowFee ?? 0,
      noShowFeeApplied: existing?.noShowFeeApplied ?? 0,
      paymentStatus: this.mapPaymentStatus(bk.payment_status),
      backendPaymentStatus: typeof bk.payment_status === 'string' ? bk.payment_status : undefined,
      backendStatus: statusStr || undefined,
      status: this.mapBookingStatus(statusStr),
      customerConfirmed:
        statusStr.toLowerCase() === 'completed' ||
        statusStr.toLowerCase() === 'delivered' ||
        existing?.customerConfirmed,
      reviewed: Boolean(bk['reviewed']) || reviewedFromStore || existing?.reviewed,
      liveLocationEnabled: false,
      progressSteps: this.buildBackendProgressSteps(
        statusStr,
        historyRows,
        dispatchRows,
        typeof bk.pickup_confirmed_at === 'string'
          ? bk.pickup_confirmed_at
          : existing?.pickupConfirmedAt,
        serviceCompletedAt,
        deliveryConfirmedAt,
        bk.created_at,
      ),
      backendItems: Array.isArray(bk.items) ? bk.items : undefined,
      backendHistory: historyRows,
      backendDispatches: dispatchRows,
      createdAt: bk.created_at ? bk.created_at.slice(0, 10) : '',
    };
  }

  toggleBookingPickupDelivery(bookingId: string): void {
    this.bookings.update((list) =>
      list.map((b) => {
        if (b.id !== bookingId || b.paymentStatus === 'paid') return b;
        const nextIncluded = !b.pickupDeliveryIncluded;
        return {
          ...b,
          pickupDeliveryIncluded: nextIncluded,
          fulfilmentMode: nextIncluded ? 'pickup_delivery' : 'self_dropoff',
          pickupFee: nextIncluded ? b.pickupFee : 0,
          deliveryFee: nextIncluded ? b.deliveryFee : 0,
        };
      }),
    );
    this.persistToStorage();
  }

  updateBookingDeliveryRecipient(
    bookingId: string,
    recipient: DeliveryRecipient | undefined,
  ): void {
    this.bookings.update((list) =>
      list.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              deliveryRecipient:
                recipient && recipient.fullName.trim() && recipient.phone.trim()
                  ? {
                      fullName: recipient.fullName.trim(),
                      phone: recipient.phone.trim(),
                      relationship: recipient.relationship?.trim() || undefined,
                    }
                  : undefined,
            }
          : b,
      ),
    );
    this.persistToStorage();
  }

  syncBookingAfterPickupVerified(bookingId: string, timestamp: string): void {
    this.bookings.update((list) =>
      list.map((b) => {
        if (b.id !== bookingId || b.status === 'cancelled' || b.status === 'completed') {
          return b;
        }
        return {
          ...b,
          status: 'active',
          progressSteps: b.progressSteps.map((s) =>
            s.key === 'confirmed' ||
            s.key === 'preparing' ||
            s.key === 'on_the_way' ||
            s.key === 'arrived'
              ? {...s, completed: true, timestamp: s.timestamp ?? timestamp}
              : s,
          ),
        };
      }),
    );
    this.persistToStorage();
  }

  syncBookingAfterDeliveryVerified(
    bookingId: string,
    legType: 'customer_to_provider' | 'provider_to_customer',
    timestamp: string,
  ): void {
    this.bookings.update((list) =>
      list.map((b) => {
        if (b.id !== bookingId || b.status === 'cancelled') return b;
        if (legType === 'customer_to_provider') {
          return {
            ...b,
            status: 'active',
            progressSteps: b.progressSteps.map((s) =>
              s.key === 'in_progress'
                ? {...s, completed: true, timestamp: s.timestamp ?? timestamp}
                : s,
            ),
          };
        }
        return {
          ...b,
          status: 'completed',
          customerConfirmed: true,
          progressSteps: b.progressSteps.map((s) => ({
            ...s,
            completed: true,
            timestamp: s.timestamp ?? timestamp,
          })),
        };
      }),
    );
    this.persistToStorage();
  }

  toggleBookingNoShowFee(bookingId: string): void {
    this.bookings.update((list) =>
      list.map((b) => {
        if (b.id !== bookingId || b.paymentStatus === 'paid') return b;
        const nextApplied = b.noShowFeeApplied > 0 ? 0 : b.noShowFee || DEFAULT_NO_SHOW_FEE;
        return {
          ...b,
          noShowFeeApplied: nextApplied,
        };
      }),
    );
    this.persistToStorage();
  }

  async refreshBookings(fallbackAddr: SavedAddress): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.bookingsStatus.set('loading');
    this.bookingsError.set(null);
    try {
      const [bookingsRes, historyRes] = await Promise.allSettled([
        this.customerApi.listBookings(),
        this.customerApi.getBookingHistory(),
      ]);
      if (bookingsRes.status === 'rejected' && historyRes.status === 'rejected') {
        throw bookingsRes.reason;
      }
      const rows = bookingsRes.status === 'fulfilled' ? bookingsRes.value : [];
      const liveBookings: Booking[] = rows.map((bk) =>
        this.mapBackendBookingToModel(bk, fallbackAddr),
      );
      if (historyRes.status === 'fulfilled' && Array.isArray(historyRes.value)) {
        const seenIds = new Set(liveBookings.map((b) => b.id));
        for (const h of historyRes.value) {
          if (!h.id || seenIds.has(h.id)) continue;
          const agreed =
            typeof h.agreed_price_kobo === 'number' ? Math.round(h.agreed_price_kobo / 100) : 0;
          const statusStr = String(h.status ?? '');
          liveBookings.push(
            this.mapBackendBookingToModel(
              {
                id: h.id,
                $id: h.id,
                booking_reference: String(h.booking_reference ?? h.id),
                status: statusStr,
                agreed_price_kobo:
                  typeof h.agreed_price_kobo === 'number' ? h.agreed_price_kobo : agreed * 100,
                total_reserved_kobo:
                  typeof h.total_reserved_kobo === 'number' ? h.total_reserved_kobo : undefined,
                scheduled_date: h.scheduled_date ? String(h.scheduled_date) : undefined,
                scheduled_time: h.scheduled_time ? String(h.scheduled_time) : undefined,
                provider_id: h.provider_id ? String(h.provider_id) : undefined,
                items: [],
                history: [],
                created_at: h.created_at,
              },
              fallbackAddr,
            ),
          );
        }
      }
      this.bookings.set(liveBookings);
      this.syncActiveBookingReference(liveBookings);
      this.bookingsStatus.set('ready');
      this.persistToStorage();
    } catch (err: unknown) {
      this.bookingsStatus.set('error');
      this.bookingsError.set(formatApiErrorMessage(err, 'Could not load your bookings.'));
    }
  }

  async refreshBookingFromBackend(bookingId: string): Promise<Booking | undefined> {
    if (!bookingId || !this.customerApi.hasLiveSession()) return this.getBooking(bookingId);
    try {
      const existing = this.getBooking(bookingId);
      const bk = await this.customerApi.getBooking(bookingId);
      const mapped = this.mapBackendBookingToModel(bk, existing?.address);
      this.bookings.update((list) => {
        const idx = list.findIndex(
          (item) => item.id === mapped.id || item.backendBookingId === mapped.id,
        );
        if (idx === -1) return [mapped, ...list];
        const next = [...list];
        const prev = next[idx];
        next[idx] = {
          ...prev,
          ...mapped,
          branchLatitude: mapped.branchLatitude ?? prev.branchLatitude,
          branchLongitude: mapped.branchLongitude ?? prev.branchLongitude,
        };
        return next;
      });
      this.persistToStorage();
      return mapped;
    } catch {
      return this.getBooking(bookingId);
    }
  }

  async cancelOrderWithCustomerApi(
    orderId: string,
    reason?: string,
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to cancel this order.'};
    }
    try {
      await this.customerApi.cancelOrder(orderId, reason ? {reason} : {});
      this.requests.update((list) =>
        list.map((r) =>
          r.id === orderId || r.backendOrderId === orderId ? {...r, status: 'cancelled'} : r,
        ),
      );
      this.persistToStorage();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to cancel order.')};
    }
  }

  async openDisputeWithCustomerApi(
    bookingId: string,
    reason: string,
    description: string,
    onDisputeCreated?: (targetBookingId: string) => void,
  ): Promise<{ok: boolean; error?: string; dispute?: CustomerDisputeRecord}> {
    const existing = this.getBooking(bookingId);
    const targetBookingId = existing?.backendBookingId ?? bookingId;
    if (!targetBookingId) {
      return {ok: false, error: 'Booking reference is missing.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to submit a booking dispute.'};
    }
    try {
      const created = await this.customerApi.openBookingDispute(targetBookingId, {
        reason: reason.trim(),
        description: description.trim(),
      });
      const record: CustomerDisputeRecord = {
        id: String(created.id ?? created.$id ?? `dispute-${Date.now()}`),
        bookingId: existing?.id ?? targetBookingId,
        bookingReference: existing?.reference ?? targetBookingId,
        reason: reason.trim(),
        description: description.trim(),
        submittedAt: created.created_at ?? created.$createdAt ?? new Date().toISOString(),
        statusLabel: 'Submitted for review',
      };
      this.disputes.update((list) => [record, ...list]);
      onDisputeCreated?.(targetBookingId);
      return {ok: true, dispute: record};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to open dispute.')};
    }
  }

  getReviewForBooking(bookingOrId: string | Booking | undefined): ProviderReview | undefined {
    if (!bookingOrId) return undefined;
    const id = typeof bookingOrId === 'string' ? bookingOrId : bookingOrId.id;
    const backendId = typeof bookingOrId === 'string' ? undefined : bookingOrId.backendBookingId;
    const ref = typeof bookingOrId === 'string' ? undefined : bookingOrId.reference;
    return this.myReviews().find(
      (r) =>
        (r.bookingId && (r.bookingId === id || (backendId && r.bookingId === backendId))) ||
        (ref && r.bookingId === ref),
    );
  }

  async refreshReviewsFromBackend(authorName: string): Promise<ProviderReview[]> {
    if (!this.customerApi.hasLiveSession()) return this.myReviews();
    try {
      const rows = await this.customerApi.listReviews();
      const liveReviews: ProviderReview[] = rows.map((r) => ({
        id: r.id,
        bookingId: typeof r.booking_id === 'string' ? r.booking_id : undefined,
        backendReviewId: r.id,
        authorName,
        rating: Number(r.rating ?? 5),
        comment: String(r.comment ?? ''),
        dateLabel: r.created_at ? r.created_at.slice(0, 10) : '',
        createdAt: r.created_at,
        serviceName: String(r.service_name ?? r.provider?.public_brand_name ?? 'Service'),
      }));
      this.myReviews.set(liveReviews);
      const reviewedIds = new Set(
        liveReviews.map((r) => r.bookingId).filter((id): id is string => Boolean(id)),
      );
      if (reviewedIds.size > 0) {
        this.bookings.update((list) =>
          list.map((bk) =>
            reviewedIds.has(bk.id) || (bk.backendBookingId && reviewedIds.has(bk.backendBookingId))
              ? {...bk, reviewed: true}
              : bk,
          ),
        );
      }
      this.persistToStorage();
      return liveReviews;
    } catch {
      return this.myReviews();
    }
  }

  async submitReviewWithCustomerApi(
    bookingId: string,
    rating: number,
    comment: string,
    authorName: string,
    onReviewCreated?: (review: ProviderReview, booking: Booking) => void,
    photoUrl?: string,
  ): Promise<{ok: boolean; error?: string; alreadyReviewed?: boolean}> {
    const booking = this.getBooking(bookingId);
    if (!booking) {
      return {ok: false, error: 'Booking not found.'};
    }
    if (booking.status !== 'completed') {
      return {ok: false, error: 'Reviews can only be submitted after booking completion.'};
    }
    if (booking.reviewed || this.getReviewForBooking(booking)) {
      return {
        ok: false,
        alreadyReviewed: true,
        error: 'You have already submitted a review for this booking.',
      };
    }
    const targetBookingId = booking.backendBookingId ?? booking.id;
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to submit a review.'};
    }
    if (!targetBookingId) {
      return {ok: false, error: 'Booking identifier is missing.'};
    }

    try {
      const created = await this.customerApi.createReview({
        bookingId: targetBookingId,
        rating,
        comment: comment.trim(),
      });
      const review: ProviderReview = {
        id: typeof created?.id === 'string' ? created.id : `rev-${Date.now()}`,
        bookingId: booking.backendBookingId ?? booking.id,
        backendReviewId: typeof created?.id === 'string' ? created.id : undefined,
        authorName,
        rating,
        comment: comment.trim(),
        dateLabel: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        serviceName: booking.serviceName,
        photoUrl,
      };
      this.myReviews.update((list) => [
        review,
        ...list.filter((item) => item.bookingId !== review.bookingId),
      ]);
      this.bookings.update((list) =>
        list.map((b) => (b.id === booking.id ? {...b, reviewed: true} : b)),
      );
      this.persistToStorage();
      onReviewCreated?.(review, booking);
      await Promise.allSettled([
        this.refreshReviewsFromBackend(authorName),
        this.refreshBookingFromBackend(targetBookingId),
      ]);
      return {ok: true};
    } catch (err: unknown) {
      const apiErr = extractApiError(err);
      const errText = (
        Array.isArray(apiErr.message)
          ? apiErr.message.join(' ')
          : String(apiErr.message ?? '')
      ).toLowerCase();
      if (apiErr.statusCode === 409 || errText.includes('already')) {
        await this.refreshReviewsFromBackend(authorName);
        return {
          ok: false,
          alreadyReviewed: true,
          error: formatApiErrorMessage(err, 'You have already reviewed this booking.'),
        };
      }
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to submit review.')};
    }
  }
}
