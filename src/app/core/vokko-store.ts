import {computed, Injectable, signal} from '@angular/core';
import {
  ActivityNotification,
  Booking,
  BookingChatMessage,
  BookingDraft,
  BookingMode,
  CustomerProfile,
  DeliveryRecipient,
  PaymentMethod,
  ProviderBrand,
  ProviderReview,
  SavedAddress,
  ServiceCategory,
  ServiceItem,
  ServiceOffer,
  ServiceRequest,
  SupportTicket,
  TransactionRecord,
} from './models';
import {
  IMG_CLEANING,
  INITIAL_ADDRESSES,
  INITIAL_BOOKINGS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_OFFERS,
  INITIAL_PAYMENT_METHODS,
  INITIAL_PROFILE,
  INITIAL_REQUESTS,
  INITIAL_TICKETS,
  INITIAL_TRANSACTIONS,
  POPULAR_SEARCHES,
  PROVIDERS,
  RECENT_SEARCHES_DEFAULT,
  SERVICE_CATEGORIES,
  SERVICES,
} from './seed-data';

const STORAGE_KEY = 'vokko_marketplace_state_v1';

export const DEFAULT_PICKUP_FEE = 1000;
export const DEFAULT_DELIVERY_FEE = 1000;
export const DEFAULT_NO_SHOW_FEE = 2000;

interface PersistedState {
  isAuthenticated: boolean;
  profile: CustomerProfile;
  addresses: SavedAddress[];
  activeAddressId: string;
  requests: ServiceRequest[];
  offers: ServiceOffer[];
  bookings: Booking[];
  paymentMethods: PaymentMethod[];
  transactions: TransactionRecord[];
  notifications: ActivityNotification[];
  tickets: SupportTicket[];
  recentSearches: string[];
  myReviews: ProviderReview[];
  providers: ProviderBrand[];
  chatMessages: Record<string, BookingChatMessage[]>;
}

@Injectable({providedIn: 'root'})
export class VokkoStore {
  readonly categories = signal<ServiceCategory[]>(SERVICE_CATEGORIES);
  readonly services = signal<ServiceItem[]>(SERVICES);
  readonly providers = signal<ProviderBrand[]>(PROVIDERS);

  readonly isAuthenticated = signal<boolean>(true);
  readonly profile = signal<CustomerProfile>(INITIAL_PROFILE);
  readonly addresses = signal<SavedAddress[]>(INITIAL_ADDRESSES);
  readonly activeAddressId = signal<string>(INITIAL_ADDRESSES[0].id);

  readonly requests = signal<ServiceRequest[]>(INITIAL_REQUESTS);
  readonly offers = signal<ServiceOffer[]>(INITIAL_OFFERS);
  readonly bookings = signal<Booking[]>(INITIAL_BOOKINGS);
  readonly paymentMethods = signal<PaymentMethod[]>(INITIAL_PAYMENT_METHODS);
  readonly transactions = signal<TransactionRecord[]>(INITIAL_TRANSACTIONS);
  readonly notifications = signal<ActivityNotification[]>(INITIAL_NOTIFICATIONS);
  readonly tickets = signal<SupportTicket[]>(INITIAL_TICKETS);
  readonly recentSearches = signal<string[]>(RECENT_SEARCHES_DEFAULT);
  readonly popularSearches = signal<string[]>(POPULAR_SEARCHES);
  readonly myReviews = signal<ProviderReview[]>([]);
  readonly chatMessages = signal<Record<string, BookingChatMessage[]>>(INITIAL_CHAT_MESSAGES);

  // Session-only UI flags
  readonly smartPopupDismissedInSession = signal<boolean>(false);
  readonly bookingDraft = signal<BookingDraft>({
    categoryId: 'home-cleaning',
    serviceId: 'standard-home-clean',
    bookingMode: 'book',
    answers: {},
    additionalDetails: '',
    specialInstructions: '',
    photos: [],
    addressId: INITIAL_ADDRESSES[0].id,
    scheduledDate: '2026-11-23',
    scheduledSlot: '10:00 AM',
    flexibleSchedule: false,
    budgetAmount: null,
  });

  readonly activeAddress = computed(() => {
    const list = this.addresses();
    return list.find((a) => a.id === this.activeAddressId()) ?? list.find((a) => a.isDefault) ?? list[0];
  });

  readonly unreadNotificationCount = computed(
    () => this.notifications().filter((n) => !n.read).length,
  );

  readonly openRequests = computed(() =>
    this.requests().filter((r) => r.status === 'open'),
  );

  readonly nearbyProviders = computed(() => {
    const area = this.activeAddress()?.area ?? 'Victoria Island';
    return [...this.providers()]
      .filter((p) => p.operatingAreas.includes(area))
      .sort((a, b) => (a.distanceByArea[area] ?? 99) - (b.distanceByArea[area] ?? 99));
  });

  readonly completedBookingsForRebook = computed(() =>
    this.bookings().filter((b) => b.status === 'completed'),
  );

  constructor() {
    this.restoreState();
  }

  private restoreState(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (typeof parsed.isAuthenticated === 'boolean') {
        this.isAuthenticated.set(parsed.isAuthenticated);
      }
      if (parsed.profile) this.profile.set(parsed.profile);
      if (parsed.addresses?.length) this.addresses.set(parsed.addresses);
      if (parsed.activeAddressId) this.activeAddressId.set(parsed.activeAddressId);
      if (parsed.requests) {
        this.requests.set(
          parsed.requests.map((r) => ({
            ...r,
            bookingMode: r.bookingMode ?? 'book',
          })),
        );
      }
      if (parsed.offers) this.offers.set(parsed.offers);
      if (parsed.bookings) {
        this.bookings.set(
          parsed.bookings.map((b) => {
            const isLaundry = this.isLaundryCategory(b.categoryId);
            const pickupDeliveryIncluded =
              typeof b.pickupDeliveryIncluded === 'boolean' ? b.pickupDeliveryIncluded : isLaundry;
            return {
              ...b,
              bookingMode: b.bookingMode ?? 'book',
              pickupDeliveryIncluded,
              pickupFee:
                typeof b.pickupFee === 'number'
                  ? b.pickupFee
                  : pickupDeliveryIncluded
                    ? DEFAULT_PICKUP_FEE
                    : 0,
              deliveryFee:
                typeof b.deliveryFee === 'number'
                  ? b.deliveryFee
                  : pickupDeliveryIncluded
                    ? DEFAULT_DELIVERY_FEE
                    : 0,
              noShowFee: typeof b.noShowFee === 'number' ? b.noShowFee : DEFAULT_NO_SHOW_FEE,
              noShowFeeApplied: typeof b.noShowFeeApplied === 'number' ? b.noShowFeeApplied : 0,
            };
          }),
        );
      }
      if (parsed.paymentMethods?.length) this.paymentMethods.set(parsed.paymentMethods);
      if (parsed.transactions) this.transactions.set(parsed.transactions);
      if (parsed.notifications) this.notifications.set(parsed.notifications);
      if (parsed.tickets) this.tickets.set(parsed.tickets);
      if (parsed.recentSearches) this.recentSearches.set(parsed.recentSearches);
      if (parsed.myReviews) this.myReviews.set(parsed.myReviews);
      if (parsed.providers?.length) {
        this.providers.set(
          parsed.providers.map((p) => {
            const seedMatch = PROVIDERS.find((sp) => sp.id === p.id);
            return {
              ...p,
              phone: p.phone || seedMatch?.phone || '+234 803 410 2910',
              dispatchContactName:
                p.dispatchContactName || seedMatch?.dispatchContactName || `${p.name} Dispatch Desk`,
              facilityAddress: p.facilityAddress ?? seedMatch?.facilityAddress ?? {
                street: 'Victoria Island Hub',
                area: p.operatingAreas[0] ?? 'Victoria Island',
                city: 'Lagos',
              },
            };
          }),
        );
      }
      if (parsed.chatMessages) {
        this.chatMessages.set({...INITIAL_CHAT_MESSAGES, ...parsed.chatMessages});
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  private persist(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      const state: PersistedState = {
        isAuthenticated: this.isAuthenticated(),
        profile: this.profile(),
        addresses: this.addresses(),
        activeAddressId: this.activeAddressId(),
        requests: this.requests(),
        offers: this.offers(),
        bookings: this.bookings(),
        paymentMethods: this.paymentMethods(),
        transactions: this.transactions(),
        notifications: this.notifications(),
        tickets: this.tickets(),
        recentSearches: this.recentSearches(),
        myReviews: this.myReviews(),
        providers: this.providers(),
        chatMessages: this.chatMessages(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  formatNgn(amount: number): string {
    return `₦${Math.round(amount).toLocaleString('en-NG')}`;
  }

  getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  getCategory(id: string): ServiceCategory | undefined {
    return this.categories().find((c) => c.id === id);
  }

  getService(id: string): ServiceItem | undefined {
    return this.services().find((s) => s.id === id);
  }

  getProvider(id: string): ProviderBrand | undefined {
    return this.providers().find((p) => p.id === id);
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

  isLaundryCategory(categoryId: string): boolean {
    return categoryId === 'laundry' || categoryId === 'dry-cleaning';
  }

  estimatePlatformFee(serviceAmount: number): number {
    return Math.max(500, Math.round((serviceAmount * 0.03) / 50) * 50);
  }

  getBookingTotal(booking: Booking): number {
    return (
      booking.agreedPrice +
      (booking.pickupFee ?? 0) +
      (booking.deliveryFee ?? 0) +
      booking.platformFee +
      (booking.noShowFeeApplied ?? 0)
    );
  }

  toggleBookingPickupDelivery(bookingId: string): void {
    this.bookings.update((list) =>
      list.map((b) => {
        if (b.id !== bookingId || b.paymentStatus === 'paid') return b;
        const nextIncluded = !b.pickupDeliveryIncluded;
        return {
          ...b,
          pickupDeliveryIncluded: nextIncluded,
          pickupFee: nextIncluded ? DEFAULT_PICKUP_FEE : 0,
          deliveryFee: nextIncluded ? DEFAULT_DELIVERY_FEE : 0,
        };
      }),
    );
    this.persist();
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
    this.persist();
  }

  pushLogisticsNotification(title: string, description: string, route: string): void {
    this.notifications.update((list) => [
      {
        id: `act-log-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        category: 'bookings',
        title,
        description,
        timestamp: 'Just now',
        read: false,
        route,
      },
      ...list,
    ]);
    this.persist();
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
            s.key === 'confirmed' || s.key === 'preparing' || s.key === 'on_the_way' || s.key === 'arrived'
              ? {...s, completed: true, timestamp: s.timestamp ?? timestamp}
              : s,
          ),
        };
      }),
    );
    this.persist();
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
    this.persist();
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
    this.persist();
  }

  getChatMessages(bookingId: string): BookingChatMessage[] {
    return this.chatMessages()[bookingId] ?? [];
  }

  sendChatMessage(bookingId: string, text: string): void {
    const clean = text.trim();
    if (!clean) return;
    const booking = this.getBooking(bookingId);
    const provider = booking ? this.getProvider(booking.providerId) : undefined;
    const nowLabel = new Date().toLocaleTimeString('en-NG', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const customerMsg: BookingChatMessage = {
      id: `chat-c-${Date.now()}`,
      bookingId,
      sender: 'customer',
      senderName: this.profile().fullName,
      text: clean,
      timestamp: nowLabel,
    };

    this.chatMessages.update((map) => ({
      ...map,
      [bookingId]: [...(map[bookingId] ?? []), customerMsg],
    }));
    this.persist();

    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        const lower = clean.toLowerCase();
        const replyText = lower.includes('pickup') || lower.includes('delivery')
          ? `Confirmed — our rider will handle doorstep pickup and return delivery for ${booking?.serviceName ?? 'your laundry'} at your scheduled slot.`
          : lower.includes('eta') || lower.includes('where') || lower.includes('far')
            ? `We are on schedule for ${booking?.scheduledSlot ?? 'your slot'} and will notify you as we approach ${booking?.address.area ?? 'your gate'}.`
            : `Received, thank you! ${provider?.name ?? 'Our team'} has noted your message for ${booking?.reference ?? 'this booking'}.`;

        const providerReply: BookingChatMessage = {
          id: `chat-p-${Date.now()}`,
          bookingId,
          sender: 'provider',
          senderName: provider?.name ?? 'Provider',
          text: replyText,
          timestamp: 'Just now',
        };
        this.chatMessages.update((map) => ({
          ...map,
          [bookingId]: [...(map[bookingId] ?? []), providerReply],
        }));
        this.persist();
      }, 650);
    }
  }

  login(emailOrPhone: string): void {
    this.isAuthenticated.set(true);
    if (emailOrPhone.includes('@')) {
      this.profile.update((p) => ({...p, email: emailOrPhone}));
    }
    this.persist();
  }

  register(fullName: string, email: string, phone: string): void {
    const parts = fullName.trim().split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase();
    this.profile.update((p) => ({
      ...p,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      initials,
    }));
    this.isAuthenticated.set(true);
    this.persist();
  }

  logout(): void {
    this.isAuthenticated.set(false);
    this.persist();
  }

  addRecentSearch(term: string): void {
    const clean = term.trim();
    if (!clean) return;
    this.recentSearches.update((list) => [clean, ...list.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6));
    this.persist();
  }

  clearRecentSearches(): void {
    this.recentSearches.set([]);
    this.persist();
  }

  setActiveAddress(addressId: string): void {
    this.activeAddressId.set(addressId);
    this.bookingDraft.update((d) => ({...d, addressId}));
    this.persist();
  }

  addAddress(addr: Omit<SavedAddress, 'id'>): SavedAddress {
    const created: SavedAddress = {
      ...addr,
      id: `addr-${Date.now()}`,
    };
    this.addresses.update((list) => {
      const normalized = created.isDefault ? list.map((a) => ({...a, isDefault: false})) : list;
      return [...normalized, created];
    });
    if (created.isDefault) {
      this.activeAddressId.set(created.id);
    }
    this.persist();
    return created;
  }

  updateAddress(updated: SavedAddress): void {
    this.addresses.update((list) =>
      list.map((a) => {
        if (a.id === updated.id) return updated;
        return updated.isDefault ? {...a, isDefault: false} : a;
      }),
    );
    if (updated.isDefault) {
      this.activeAddressId.set(updated.id);
    }
    this.persist();
  }

  deleteAddress(addressId: string): void {
    this.addresses.update((list) => {
      const remaining = list.filter((a) => a.id !== addressId);
      if (remaining.length && !remaining.some((a) => a.isDefault)) {
        remaining[0] = {...remaining[0], isDefault: true};
      }
      return remaining;
    });
    if (this.activeAddressId() === addressId) {
      const fallback = this.addresses()[0];
      if (fallback) this.activeAddressId.set(fallback.id);
    }
    this.persist();
  }

  setDefaultAddress(addressId: string): void {
    this.addresses.update((list) =>
      list.map((a) => ({...a, isDefault: a.id === addressId})),
    );
    this.activeAddressId.set(addressId);
    this.persist();
  }

  matchServiceFromDescription(description: string): {
    categoryId: string;
    serviceId: string;
    categoryName: string;
    serviceName: string;
    matched: boolean;
  } {
    const q = description.toLowerCase().trim();
    const fallbackService = this.getService('standard-home-clean') ?? this.services()[0];
    const fallbackCategory = this.getCategory(fallbackService.categoryId);

    if (!q) {
      return {
        categoryId: fallbackService.categoryId,
        serviceId: fallbackService.id,
        categoryName: fallbackCategory?.name ?? 'Home Cleaning',
        serviceName: fallbackService.name,
        matched: false,
      };
    }

    const rules: {serviceId: string; keywords: string[]}[] = [
      {
        serviceId: 'express-dry-cleaning',
        keywords: ['dry clean', 'suit', 'suits', 'agbada', 'native', 'silk', 'gown', 'blazer', 'dress', 'jacket', 'curtain'],
      },
      {
        serviceId: 'wash-fold-laundry',
        keywords: ['laundry', 'wash', 'fold', 'iron', 'ironing', 'clothes', 'shirt', 'shirts', 'linen', 'towel', 'garment', 'pressing'],
      },
      {
        serviceId: 'sofa-steam-clean',
        keywords: ['sofa', 'couch', 'upholstery', 'sectional', 'armchair', 'cushion', 'cushion', 'seater', 'settee', 'chair'],
      },
      {
        serviceId: 'carpet-deep-wash',
        keywords: ['carpet', 'rug', 'rugs', 'mat', 'floor rug', 'shag'],
      },
      {
        serviceId: 'mattress-sanitization',
        keywords: ['mattress', 'bed', 'dust mite', 'allergen', 'sanitize bed'],
      },
      {
        serviceId: 'office-studio-care',
        keywords: ['office', 'workspace', 'studio', 'desk', 'desks', 'clinic', 'showroom', 'commercial', 'meeting room'],
      },
      {
        serviceId: 'shortlet-turnover',
        keywords: ['short-let', 'shortlet', 'airbnb', 'guest', 'turnover', 'renovation', 'post-construction', 'property care', 'facility'],
      },
      {
        serviceId: 'deep-home-clean',
        keywords: ['deep clean', 'degrease', 'oven', 'fridge', 'cabinet', 'grout', 'move in', 'move-in', 'move out', 'intensive'],
      },
      {
        serviceId: 'standard-home-clean',
        keywords: ['clean', 'cleaning', 'house', 'apartment', 'duplex', 'flat', 'bedroom', 'bathroom', 'kitchen', 'floor', 'mop', 'dust'],
      },
    ];

    let bestServiceId: string | null = null;
    let bestScore = 0;

    for (const rule of rules) {
      let score = 0;
      for (const kw of rule.keywords) {
        if (q.includes(kw)) {
          score += kw.includes(' ') ? 3 : 2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestServiceId = rule.serviceId;
      }
    }

    const chosen = (bestServiceId ? this.getService(bestServiceId) : undefined) ?? fallbackService;
    const cat = this.getCategory(chosen.categoryId);

    return {
      categoryId: chosen.categoryId,
      serviceId: chosen.id,
      categoryName: cat?.name ?? 'Home Cleaning',
      serviceName: chosen.name,
      matched: bestScore > 0,
    };
  }

  initBookingDraft(params?: {
    categoryId?: string;
    serviceId?: string;
    providerId?: string;
    recurring?: boolean;
    bookingMode?: BookingMode;
    additionalDetails?: string;
  }): void {
    const provider = params?.providerId ? this.getProvider(params.providerId) : undefined;
    const defaultServiceId =
      params?.serviceId ??
      provider?.serviceIds[0] ??
      (params?.categoryId
        ? this.services().find((s) => s.categoryId === params.categoryId)?.id
        : undefined) ??
      'standard-home-clean';
    const service = this.getService(defaultServiceId) ?? this.services()[0];
    const resolvedCategoryId = params?.categoryId ?? service.categoryId;
    const answers: Record<string, string | number | boolean | string[]> = {};
    if (params?.recurring) {
      answers['frequency'] = 'Bi-weekly';
    }
    if (this.isLaundryCategory(resolvedCategoryId)) {
      answers['pickupDelivery'] = true;
    }
    this.bookingDraft.set({
      categoryId: resolvedCategoryId,
      serviceId: service.id,
      bookingMode: params?.bookingMode ?? 'book',
      preselectedProviderId: params?.providerId,
      answers,
      additionalDetails: params?.additionalDetails?.trim() ?? '',
      specialInstructions: '',
      photos: [],
      addressId: this.activeAddress()?.id ?? this.addresses()[0].id,
      deliveryRecipient: undefined,
      scheduledDate: '2026-11-23',
      scheduledSlot: '10:00 AM',
      flexibleSchedule: false,
      budgetAmount: service.budgetGuidance?.min ?? service.startingPrice ?? 15000,
    });
  }

  updateBookingDraft(patch: Partial<BookingDraft>): void {
    this.bookingDraft.update((current) => ({...current, ...patch}));
  }

  submitServiceRequest(): ServiceRequest {
    const draft = this.bookingDraft();
    const service = this.getService(draft.serviceId) ?? this.services()[0];
    const address =
      this.addresses().find((a) => a.id === draft.addressId) ?? this.activeAddress();
    const budget = draft.budgetAmount ?? service.startingPrice ?? 15000;
    const bookingMode = draft.bookingMode ?? 'book';
    const isInstant = bookingMode === 'instant';
    const reqId = `req-${Date.now()}`;
    const refNum = `VK-REQ-${Math.floor(8500 + Math.random() * 1400)}`;

    const newRequest: ServiceRequest = {
      id: reqId,
      reference: refNum,
      categoryId: service.categoryId,
      serviceId: service.id,
      serviceName: service.name,
      bookingMode,
      preselectedProviderId: draft.preselectedProviderId,
      answers: {...draft.answers},
      additionalDetails: draft.additionalDetails,
      specialInstructions: draft.specialInstructions,
      photos: [...draft.photos],
      address,
      deliveryRecipient: draft.deliveryRecipient,
      scheduledDate: draft.scheduledDate,
      scheduledSlot: draft.scheduledSlot,
      flexibleSchedule: draft.flexibleSchedule,
      budgetAmount: budget,
      createdAt: 'Just now',
      status: 'open',
    };

    this.requests.update((list) => [newRequest, ...list]);

    // Generate realistic matching offers from eligible marketplace providers
    const eligibleProviders = draft.preselectedProviderId
      ? this.providers().filter((p) => p.id === draft.preselectedProviderId)
      : this.providers().filter((p) => p.serviceIds.includes(service.id));

    const providersToRespond = (
      eligibleProviders.length ? eligibleProviders : this.providers().slice(0, 2)
    ).slice(0, 3);

    const newOffers: ServiceOffer[] = providersToRespond.map((prov, index) => {
      const priceAdjustment = index === 0 ? 0 : index === 1 ? 1500 : -1000;
      const proposed = Math.max(5000, budget + priceAdjustment);
      const msg = isInstant
        ? index === 0
          ? `Priority dispatch ready for your Instant Service ${service.name} request at your proposed budget.`
          : index === 1
            ? `Fast-track crew available in ${address.area} with full equipment and eco-certified materials.`
            : `Instant priority slot open in ${address.area} on ${draft.scheduledDate}.`
        : index === 0
          ? `We reviewed your ${service.name} request and can complete it at your proposed budget.`
          : index === 1
            ? `Includes full team equipment and eco-certified materials for ${address.area}.`
            : `Available in ${address.area} on ${draft.scheduledDate} with a quick-turnaround slot.`;

      return {
        id: `off-${Date.now()}-${index}`,
        requestId: reqId,
        providerId: prov.id,
        proposedPrice: proposed,
        availabilityLabel: isInstant
          ? `${draft.scheduledDate} · Priority dispatch`
          : `${draft.scheduledDate} · ${draft.scheduledSlot}`,
        message: msg,
        createdAt: 'Just now',
        status: 'pending',
        history: [
          {
            id: `h-c-${Date.now()}-${index}`,
            sender: 'customer',
            senderName: this.profile().fullName,
            amount: budget,
            message: isInstant
              ? `Submitted Instant Service priority budget for ${service.name}.`
              : `Submitted budget for ${service.name}.`,
            timestamp: 'Just now',
            status: 'submitted',
          },
          {
            id: `h-p-${Date.now()}-${index}`,
            sender: 'provider',
            senderName: prov.name,
            amount: proposed,
            message: msg,
            timestamp: 'Just now',
            status: 'offered',
          },
        ],
      };
    });

    this.offers.update((list) => [...newOffers, ...list]);
    this.notifications.update((list) => [
      {
        id: `act-${Date.now()}`,
        category: 'offers',
        title: isInstant
          ? `${newOffers.length} priority ${newOffers.length === 1 ? 'offer' : 'offers'} received.`
          : `${newOffers.length} ${newOffers.length === 1 ? 'offer' : 'offers'} received.`,
        description: `Professionals responded to your ${isInstant ? 'Instant Service ' : ''}${service.name} request (${refNum}).`,
        timestamp: 'Just now',
        read: false,
        route: `/requests/${reqId}/offers`,
      },
      ...list,
    ]);
    this.persist();
    return newRequest;
  }

  submitCounteroffer(offerId: string, proposedAmount: number, message: string): void {
    const offer = this.getOffer(offerId);
    if (!offer) return;
    const provider = this.getProvider(offer.providerId);
    const customerMsg = message.trim() || `Can we agree on ${this.formatNgn(proposedAmount)}?`;

    // Simulate provider realistic response: accepts if within 15% of their quote, else meets halfway
    const minAcceptable = Math.round(offer.proposedPrice * 0.85);
    const providerAccepted = proposedAmount >= minAcceptable;
    const counterPrice = providerAccepted
      ? proposedAmount
      : Math.round((offer.proposedPrice + proposedAmount) / 2 / 500) * 500;

    const providerReplyText = providerAccepted
      ? `Agreed at ${this.formatNgn(proposedAmount)}. Ready when you confirm.`
      : `We can meet halfway at ${this.formatNgn(counterPrice)} to cover supplies and travel.`;

    this.offers.update((list) =>
      list.map((o) => {
        if (o.id !== offerId) return o;
        return {
          ...o,
          proposedPrice: counterPrice,
          status: providerAccepted ? 'pending' : 'countered',
          message: providerReplyText,
          history: [
            ...o.history,
            {
              id: `h-c-${Date.now()}`,
              sender: 'customer',
              senderName: this.profile().fullName,
              amount: proposedAmount,
              message: customerMsg,
              timestamp: 'Just now',
              status: 'countered',
            },
            {
              id: `h-p-${Date.now() + 1}`,
              sender: 'provider',
              senderName: provider?.name ?? 'Provider',
              amount: counterPrice,
              message: providerReplyText,
              timestamp: 'Just now',
              status: providerAccepted ? 'offered' : 'countered',
            },
          ],
        };
      }),
    );

    this.notifications.update((list) => [
      {
        id: `act-${Date.now()}`,
        category: 'offers',
        title: 'Provider responded to your counteroffer.',
        description: `${provider?.name ?? 'Provider'} updated their offer to ${this.formatNgn(counterPrice)}.`,
        timestamp: 'Just now',
        read: false,
        route: `/requests/${offer.requestId}/offers/${offer.id}`,
      },
      ...list,
    ]);
    this.persist();
  }

  acceptOffer(offerId: string): Booking | undefined {
    const offer = this.getOffer(offerId);
    if (!offer) return undefined;
    const req = this.getRequest(offer.requestId);
    if (!req) return undefined;
    const provider = this.getProvider(offer.providerId);

    this.offers.update((list) =>
      list.map((o) => {
        if (o.requestId !== req.id) return o;
        if (o.id === offerId) {
          return {
            ...o,
            status: 'accepted',
            history: [
              ...o.history,
              {
                id: `h-acc-${Date.now()}`,
                sender: 'customer',
                senderName: this.profile().fullName,
                amount: o.proposedPrice,
                message: 'Offer accepted and booking confirmed.',
                timestamp: 'Just now',
                status: 'accepted',
              },
            ],
          };
        }
        return {...o, status: 'declined'};
      }),
    );

    this.requests.update((list) =>
      list.map((r) => (r.id === req.id ? {...r, status: 'accepted'} : r)),
    );

    const platformFee = this.estimatePlatformFee(offer.proposedPrice);
    const isLaundry = this.isLaundryCategory(req.categoryId);
    const pickupDeliveryIncluded =
      req.answers['pickupDelivery'] === true ||
      (isLaundry && req.answers['pickupDelivery'] !== false);
    const pickupFee = pickupDeliveryIncluded ? DEFAULT_PICKUP_FEE : 0;
    const deliveryFee = pickupDeliveryIncluded ? DEFAULT_DELIVERY_FEE : 0;

    const newBooking: Booking = {
      id: `bk-${Date.now()}`,
      reference: `VK-BK-${Math.floor(3100 + Math.random() * 6800)}`,
      requestId: req.id,
      offerId: offer.id,
      serviceId: req.serviceId,
      serviceName: req.serviceName,
      categoryId: req.categoryId,
      bookingMode: req.bookingMode ?? 'book',
      providerId: offer.providerId,
      address: req.address,
      deliveryRecipient: req.deliveryRecipient,
      scheduledDate: req.scheduledDate,
      scheduledSlot: req.scheduledSlot,
      agreedPrice: offer.proposedPrice,
      pickupDeliveryIncluded,
      pickupFee,
      deliveryFee,
      platformFee,
      noShowFee: DEFAULT_NO_SHOW_FEE,
      noShowFeeApplied: 0,
      paymentStatus: 'pending',
      status: 'upcoming',
      liveLocationEnabled: false,
      progressSteps: [
        {key: 'confirmed', label: 'Booking confirmed', timestamp: 'Just now', completed: true},
        {key: 'preparing', label: 'Provider preparing', completed: false},
        {key: 'on_the_way', label: 'Provider on the way', completed: false},
        {key: 'arrived', label: 'Provider arrived', completed: false},
        {key: 'in_progress', label: 'Service in progress', completed: false},
        {key: 'completed', label: 'Service completed', completed: false},
      ],
      createdAt: 'Today',
    };

    this.bookings.update((list) => [newBooking, ...list]);
    this.notifications.update((list) => [
      {
        id: `act-${Date.now()}`,
        category: 'bookings',
        title: 'Your booking has been confirmed.',
        description: `${provider?.name ?? 'Provider'} is confirmed for ${req.serviceName}.`,
        timestamp: 'Just now',
        read: false,
        route: `/bookings/${newBooking.id}`,
      },
      ...list,
    ]);
    this.persist();
    return newBooking;
  }

  advanceBookingProgress(bookingId: string): void {
    this.bookings.update((list) =>
      list.map((b) => {
        if (b.id !== bookingId) return b;
        const nextIdx = b.progressSteps.findIndex((s) => !s.completed);
        if (nextIdx === -1) return b;
        const updatedSteps = b.progressSteps.map((s, idx) =>
          idx === nextIdx ? {...s, completed: true, timestamp: 'Just now'} : s,
        );
        const stepKey = updatedSteps[nextIdx].key;
        const nextStatus =
          stepKey === 'completed'
            ? 'awaiting_confirmation'
            : stepKey === 'confirmed'
              ? 'upcoming'
              : 'active';
        return {
          ...b,
          status: nextStatus,
          liveLocationEnabled: stepKey === 'on_the_way',
          liveLocationNote:
            stepKey === 'on_the_way'
              ? `Specialist is approaching ${b.address.area}.`
              : undefined,
          completionPhotos:
            stepKey === 'completed'
              ? [IMG_CLEANING]
              : b.completionPhotos,
          progressSteps: updatedSteps,
        };
      }),
    );
    this.persist();
  }

  confirmBookingCompletion(bookingId: string): void {
    this.bookings.update((list) =>
      list.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'completed',
              customerConfirmed: true,
              liveLocationEnabled: false,
              progressSteps: b.progressSteps.map((s) => ({
                ...s,
                completed: true,
                timestamp: s.timestamp ?? 'Just now',
              })),
            }
          : b,
      ),
    );
    this.persist();
  }

  cancelBooking(bookingId: string): void {
    this.bookings.update((list) =>
      list.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'cancelled',
              paymentStatus: b.paymentStatus === 'paid' ? 'refunded' : b.paymentStatus,
            }
          : b,
      ),
    );
    this.persist();
  }

  processCheckout(
    bookingId: string,
    methodId: string,
    simulateFailure = false,
  ): {success: boolean; transaction: TransactionRecord} {
    const booking = this.getBooking(bookingId);
    const method =
      this.paymentMethods().find((m) => m.id === methodId) ?? this.paymentMethods()[0];
    const provider = booking ? this.getProvider(booking.providerId) : undefined;
    const total = booking ? this.getBookingTotal(booking) : 0;
    const txn: TransactionRecord = {
      id: `txn-${Date.now()}`,
      reference: `TXN-${Math.floor(1000 + Math.random() * 8999)}-VK`,
      bookingId,
      bookingReference: booking?.reference ?? 'VK-BK',
      description: `${booking?.serviceName ?? 'Service'} · ${provider?.name ?? 'Provider'}`,
      amount: total,
      dateLabel: '20 Nov 2026',
      methodLabel: `${method.brand} •••• ${method.last4}`,
      status: simulateFailure ? 'failed' : 'successful',
    };

    this.transactions.update((list) => [txn, ...list]);
    if (booking) {
      this.bookings.update((list) =>
        list.map((b) =>
          b.id === bookingId
            ? {...b, paymentStatus: simulateFailure ? 'failed' : 'paid'}
            : b,
        ),
      );
    }

    if (!simulateFailure) {
      this.notifications.update((list) => [
        {
          id: `act-${Date.now()}`,
          category: 'payments',
          title: 'Your payment was successful.',
          description: `${this.formatNgn(total)} paid via ${txn.methodLabel} for ${booking?.reference}.`,
          timestamp: 'Just now',
          read: false,
          route: `/bookings/${bookingId}`,
        },
        ...list,
      ]);
    }

    this.persist();
    return {success: !simulateFailure, transaction: txn};
  }

  submitReview(
    bookingId: string,
    rating: number,
    comment: string,
    photoUrl?: string,
  ): void {
    const booking = this.getBooking(bookingId);
    if (!booking) return;
    const review: ProviderReview = {
      id: `rev-${Date.now()}`,
      authorName: this.profile().fullName,
      rating,
      comment: comment.trim(),
      dateLabel: '20 Nov 2026',
      serviceName: booking.serviceName,
      photoUrl,
    };

    this.providers.update((list) =>
      list.map((p) => {
        if (p.id !== booking.providerId) return p;
        const newCount = p.reviewCount + 1;
        const newRating = Number(((p.rating * p.reviewCount + rating) / newCount).toFixed(1));
        return {
          ...p,
          rating: newRating,
          reviewCount: newCount,
          reviews: [review, ...p.reviews],
        };
      }),
    );

    this.myReviews.update((list) => [review, ...list]);
    this.bookings.update((list) =>
      list.map((b) => (b.id === bookingId ? {...b, reviewed: true} : b)),
    );
    this.persist();
  }

  addPaymentMethod(method: Omit<PaymentMethod, 'id'>): void {
    const created: PaymentMethod = {
      ...method,
      id: `pm-${Date.now()}`,
    };
    this.paymentMethods.update((list) => {
      const normalized = created.isDefault ? list.map((m) => ({...m, isDefault: false})) : list;
      return [...normalized, created];
    });
    this.persist();
  }

  setDefaultPaymentMethod(methodId: string): void {
    this.paymentMethods.update((list) =>
      list.map((m) => ({...m, isDefault: m.id === methodId})),
    );
    this.persist();
  }

  removePaymentMethod(methodId: string): void {
    this.paymentMethods.update((list) => {
      const remaining = list.filter((m) => m.id !== methodId);
      if (remaining.length && !remaining.some((m) => m.isDefault)) {
        remaining[0] = {...remaining[0], isDefault: true};
      }
      return remaining;
    });
    this.persist();
  }

  markNotificationRead(id: string): void {
    this.notifications.update((list) =>
      list.map((n) => (n.id === id ? {...n, read: true} : n)),
    );
    this.persist();
  }

  markAllNotificationsRead(): void {
    this.notifications.update((list) => list.map((n) => ({...n, read: true})));
    this.persist();
  }

  updateProfile(patch: Partial<CustomerProfile>): void {
    this.profile.update((p) => {
      const next = {...p, ...patch};
      const parts = next.fullName.trim().split(/\s+/);
      next.initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : next.fullName.slice(0, 2).toUpperCase();
      return next;
    });
    this.persist();
  }

  submitSupportTicket(subject: string, description: string, bookingReference?: string): void {
    const ticket: SupportTicket = {
      id: `tkt-${Date.now()}`,
      reference: `SUP-${Math.floor(410 + Math.random() * 580)}`,
      subject: subject.trim(),
      bookingReference: bookingReference || undefined,
      description: description.trim(),
      createdAt: 'Just now',
      status: 'open',
    };
    this.tickets.update((list) => [ticket, ...list]);
    this.persist();
  }
}
