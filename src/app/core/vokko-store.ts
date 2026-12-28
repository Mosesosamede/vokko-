import {computed, inject, Injectable, signal} from '@angular/core';
import {
  buildOrderPayloadItems,
  CategorySelectionSummary,
  computeCategorySelectionSummary,
  computeSelectedItemQuantity,
  isItemizedServiceCategory,
  isLaundryOrDryCleaningText,
  matchesCatalogueSearchQuery,
  resolveProductVariationGroup,
  resolveSingleOrderSubcategoryId,
  sanitizeItemQuantity,
} from './catalogue-variations';
import {
  CreateAddressDto,
  CreateOrderDto,
  CustomerAddressRow,
  CustomerBookingRow,
  CustomerCategoryRow,
  CustomerOrderMatch,
  CustomerProductRow,
  CustomerRegisterDto,
  CustomerServiceOfferingRow,
  GETCustomerPaymentsVerifyReferenceResponse,
  GETCustomerProfileResponse,
  LoginDto,
  ServiceOperation,
  UpdateAddressDto,
  UpdateCustomerProfileDto,
} from './customer-api.models';
import {
  CustomerApiService,
  formatApiErrorMessage,
  sanitizeExternalHttpsUrl,
} from './customer-api.service';
import {
  ActivityNotification,
  Booking,
  BookingChatMessage,
  BookingDraft,
  BookingMode,
  CustomerProfile,
  DeliveryRecipient,
  LaundryGenderGroup,
  PaymentMethod,
  ProviderBrand,
  ProviderReview,
  SavedAddress,
  SelectedOrderItem,
  ServiceCategory,
  ServiceItem,
  ServiceOffer,
  ServiceRequest,
  ServiceSubcategory,
  SettlementRecord,
  SupportTicket,
  TransactionRecord,
  WalletReservation,
} from './models';
import {
  IMG_CARPET,
  IMG_CLEANING,
  IMG_LAUNDRY,
  IMG_OFFICE,
  IMG_SOFA,
} from './media-assets';

const LEGACY_MOCK_STORAGE_KEY = 'vokko_marketplace_state_v1';
const BOOKING_DRAFT_STORAGE_KEY = 'vokko_booking_draft_v1';
const RECENT_SEARCHES_KEY = 'vokko_recent_searches_v1';
const THEME_STORAGE_KEY = 'vokko_theme_v1';
const PROFILE_STORAGE_KEY = 'blimi_customer_profile_v1';
const ACTIVE_ADDRESS_STORAGE_KEY = 'vokko_active_address_id_v1';
const ACTIVE_BOOKING_REF_STORAGE_KEY = 'vokko_active_booking_ref_v1';
// Public-only catalogue cache (never stores auth tokens, wallet balances, payment methods, or PII).
const PUBLIC_CATALOGUE_CACHE_KEY = 'blimi_public_catalogue_cache_v1';
const CATALOGUE_CACHE_TTL_MS = 5 * 60 * 1000;

interface PublicCatalogueCacheSnapshot {
  savedAt: number;
  categories: ServiceCategory[];
  subcategories: ServiceSubcategory[];
  services: ServiceItem[];
}

// Never invent hardcoded platform, pickup, delivery, or no-show fees; authoritative values come from backend APIs.
export const DEFAULT_PICKUP_FEE = 0;
export const DEFAULT_DELIVERY_FEE = 0;
export const DEFAULT_NO_SHOW_FEE = 0;

function createEmptyProfile(): CustomerProfile {
  return {
    fullName: '',
    firstName: '',
    lastName: '',
    displayName: '',
    initials: 'VK',
    email: '',
    phone: '',
    notifications: {
      bookingUpdates: true,
      newOffers: true,
      paymentReceipts: true,
      promotions: false,
    },
  };
}

function createEmptyDraft(addressId = ''): BookingDraft {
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
export class VokkoStore {
  readonly customerApi = inject(CustomerApiService);
  readonly categories = signal<ServiceCategory[]>([]);
  readonly subcategories = signal<ServiceSubcategory[]>([]);
  readonly services = signal<ServiceItem[]>([]);
  readonly providers = signal<ProviderBrand[]>([]);

  readonly isAuthenticated = signal<boolean>(false);
  readonly liveApiSynced = signal<boolean>(false);
  readonly profile = signal<CustomerProfile>(createEmptyProfile());
  readonly addresses = signal<SavedAddress[]>([]);
  readonly activeAddressId = signal<string>('');

  readonly requests = signal<ServiceRequest[]>([]);
  readonly offers = signal<ServiceOffer[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly paymentMethods = signal<PaymentMethod[]>([]);
  readonly transactions = signal<TransactionRecord[]>([]);
  readonly notifications = signal<ActivityNotification[]>([]);
  readonly tickets = signal<SupportTicket[]>([]);
  readonly recentSearches = signal<string[]>([]);
  readonly popularSearches = signal<string[]>([]);
  readonly myReviews = signal<ProviderReview[]>([]);
  readonly chatMessages = signal<Record<string, BookingChatMessage[]>>({});

  // Wallet-First Accounting State
  readonly walletAvailableBalance = signal<number>(0);
  readonly walletReservedBalance = signal<number>(0);
  readonly walletReservations = signal<WalletReservation[]>([]);
  readonly walletSettlements = signal<SettlementRecord[]>([]);
  readonly walletBusy = signal<boolean>(false);

  // Theme & session-only UI flags
  readonly darkMode = signal<boolean>(true);
  readonly smartPopupDismissedInSession = signal<boolean>(false);
  readonly bookingDraft = signal<BookingDraft>(createEmptyDraft());
  readonly catalogueStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly catalogueError = signal<string | null>(null);
  readonly catalogueUsingCache = signal<boolean>(false);
  readonly sessionSyncStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly sessionSyncError = signal<string | null>(null);
  readonly profileStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly profileError = signal<string | null>(null);
  readonly addressesStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly addressesError = signal<string | null>(null);
  readonly bookingsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly bookingsError = signal<string | null>(null);
  readonly notificationsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly notificationsError = signal<string | null>(null);
  readonly activeBookingReference = signal<string>('');
  readonly isOffline = signal<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );

  private catalogueLoadPromise: Promise<void> | null = null;
  private sessionSyncPromise: Promise<void> | null = null;
  private orderSubmitPromise: Promise<ServiceRequest> | null = null;
  private minPriceByProductCache = new Map<string, number>();

  readonly servicesById = computed<Map<string, ServiceItem>>(() => {
    const map = new Map<string, ServiceItem>();
    for (const svc of this.services()) {
      map.set(svc.id, svc);
    }
    return map;
  });

  readonly activeDraftSelectedItems = computed<SelectedOrderItem[]>(() => {
    const d = this.bookingDraft();
    return d.selectedItemsByCategory[d.categoryId] ?? [];
  });

  readonly activeDraftSelectionSummary = computed<CategorySelectionSummary>(() =>
    computeCategorySelectionSummary(this.activeDraftSelectedItems(), this.servicesById()),
  );

  readonly activeAddress = computed<SavedAddress | undefined>(() => {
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
    const area = this.activeAddress()?.area ?? '';
    if (!area) return [...this.providers()];
    return [...this.providers()]
      .filter((p) => p.operatingAreas.includes(area))
      .sort((a, b) => (a.distanceByArea[area] ?? 99) - (b.distanceByArea[area] ?? 99));
  });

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

  constructor() {
    this.restoreTheme();
    this.restoreState();
    this.registerConnectivityListeners();
    void this.customerApi.initializeSession().then(() => {
      if (this.customerApi.hasLiveSession()) {
        this.isAuthenticated.set(true);
        void this.syncCustomerSessionData();
      }
    });
  }

  private registerConnectivityListeners(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => {
      this.isOffline.set(false);
      if (this.customerApi.hasLiveSession()) {
        const needsSessionRetry =
          this.sessionSyncStatus() === 'error' ||
          this.profileStatus() === 'error' ||
          this.addressesStatus() === 'error' ||
          this.bookingsStatus() === 'error' ||
          this.notificationsStatus() === 'error';
        if (needsSessionRetry) {
          void this.syncCustomerSessionData();
        } else if (this.catalogueStatus() === 'error' || this.catalogueUsingCache()) {
          void this.ensureCatalogueLoaded(true);
        }
      }
    });
    window.addEventListener('offline', () => {
      this.isOffline.set(true);
    });
  }

  setDarkMode(enabled: boolean): void {
    this.darkMode.set(enabled);
    this.applyThemeClass(enabled);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, enabled ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
    }
  }

  toggleDarkMode(): void {
    this.setDarkMode(!this.darkMode());
  }

  syncThemeDom(): void {
    this.applyThemeClass(this.darkMode());
  }

  private restoreTheme(): void {
    let enabled = true;
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'light') {
          enabled = false;
        } else if (saved === 'dark') {
          enabled = true;
        }
      } catch {
        // Ignore storage errors
      }
    }
    this.darkMode.set(enabled);
    this.applyThemeClass(enabled);
  }

  private applyThemeClass(isDark: boolean): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.classList.toggle('dark', isDark);
  }

  private restoreState(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      // Wipe any legacy mock/seed snapshot from earlier sessions
      localStorage.removeItem(LEGACY_MOCK_STORAGE_KEY);
      const rawSearches = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (rawSearches) {
        const parsed = JSON.parse(rawSearches);
        if (Array.isArray(parsed)) {
          this.recentSearches.set(parsed.filter((s): s is string => typeof s === 'string').slice(0, 6));
        }
      }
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
      const rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (rawProfile) {
        try {
          const parsedProfile = JSON.parse(rawProfile) as Partial<CustomerProfile>;
          if (parsedProfile && typeof parsedProfile === 'object') {
            this.profile.update((curr) => ({
              ...curr,
              ...parsedProfile,
              notifications: {
                ...curr.notifications,
                ...(parsedProfile.notifications ?? {}),
              },
            }));
          }
        } catch {
          // Ignore parse errors
        }
      }
      const rawActiveAddress = localStorage.getItem(ACTIVE_ADDRESS_STORAGE_KEY);
      if (rawActiveAddress) {
        this.activeAddressId.set(rawActiveAddress);
      }
      const rawActiveBookingRef = localStorage.getItem(ACTIVE_BOOKING_REF_STORAGE_KEY);
      if (rawActiveBookingRef) {
        this.activeBookingReference.set(rawActiveBookingRef);
      }
      if (this.customerApi.hasLiveSession()) {
        this.isAuthenticated.set(true);
        const user = this.customerApi.authUser();
        if (user) {
          const userEmail = typeof user.email === 'string' ? user.email : '';
          this.profile.update((curr) => {
            const firstName = user.firstName || curr.firstName || '';
            const lastName = user.lastName || curr.lastName || '';
            const displayName = user.displayName || curr.displayName || '';
            const fullName =
              user.fullName ||
              [firstName, lastName].filter(Boolean).join(' ') ||
              displayName ||
              curr.fullName ||
              '';
            const phone = user.phone || curr.phone || '';
            const parts = fullName.trim().split(/\s+/).filter(Boolean);
            const initials =
              parts.length >= 2
                ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
                : fullName.slice(0, 2).toUpperCase() || curr.initials || 'VK';
            return {
              ...curr,
              email: userEmail || curr.email,
              firstName: firstName || curr.firstName,
              lastName: lastName || curr.lastName,
              displayName: displayName || curr.displayName,
              fullName: fullName || curr.fullName,
              phone: phone || curr.phone,
              initials: initials || curr.initials || 'VK',
            };
          });
        }
        void this.syncCustomerSessionData();
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persist(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(this.recentSearches()));
      localStorage.setItem(BOOKING_DRAFT_STORAGE_KEY, JSON.stringify(this.bookingDraft()));
      if (this.activeAddressId()) {
        localStorage.setItem(ACTIVE_ADDRESS_STORAGE_KEY, this.activeAddressId());
      } else {
        localStorage.removeItem(ACTIVE_ADDRESS_STORAGE_KEY);
      }
      if (this.activeBookingReference()) {
        localStorage.setItem(ACTIVE_BOOKING_REF_STORAGE_KEY, this.activeBookingReference());
      } else {
        localStorage.removeItem(ACTIVE_BOOKING_REF_STORAGE_KEY);
      }
      const prof = this.profile();
      if (
        this.isAuthenticated() &&
        (prof.email || prof.fullName || prof.phone || prof.displayName || prof.firstName)
      ) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(prof));
      }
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

  getSubcategory(id: string): ServiceSubcategory | undefined {
    return this.subcategories().find((s) => s.id === id);
  }

  getSubcategoriesForCategory(categoryId: string): ServiceSubcategory[] {
    if (!categoryId) return [];
    return this.subcategories().filter((s) => s.categoryId === categoryId);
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
    if (!categoryId) return false;
    if (categoryId === 'laundry' || categoryId === 'dry-cleaning') return true;
    const cat = this.getCategory(categoryId);
    const descriptor = `${categoryId} ${cat?.slug ?? ''} ${cat?.name ?? ''}`;
    return isLaundryOrDryCleaningText(descriptor);
  }

  isCategoryItemized(categoryId: string): boolean {
    const cat = this.getCategory(categoryId);
    const catServices = this.services().filter((s) => s.categoryId === categoryId);
    const catSubcategories = this.getSubcategoriesForCategory(categoryId);
    return isItemizedServiceCategory(cat, catServices, catSubcategories);
  }

  /** Platform fees are calculated strictly by the backend; never compute locally. */
  estimatePlatformFee(): number | null {
    return null;
  }

  getBookingTotal(booking: Booking): number {
    if (typeof booking.totalReservedKobo === 'number' && booking.totalReservedKobo > 0) {
      return Math.round(booking.totalReservedKobo / 100);
    }
    return (
      booking.agreedPrice +
      (booking.pickupFee ?? 0) +
      (booking.deliveryFee ?? 0) +
      (booking.platformFee ?? 0) +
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
          fulfilmentMode: nextIncluded ? 'pickup_delivery' : 'self_dropoff',
          // Logistics fee is always supplied by backend logistics quotes, never hardcoded client-side.
          pickupFee: nextIncluded ? b.pickupFee : 0,
          deliveryFee: nextIncluded ? b.deliveryFee : 0,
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

  async loginWithCustomerApi(
    dto: LoginDto,
  ): Promise<{ok: boolean; error?: string}> {
    try {
      const res = await this.customerApi.login(dto);
      this.isAuthenticated.set(true);
      const user = res.user;
      const userEmail = typeof user.email === 'string' ? user.email : dto.email;

      this.profile.update((curr) => {
        const firstName = user.firstName || curr.firstName || '';
        const lastName = user.lastName || curr.lastName || '';
        const displayName = user.displayName || curr.displayName || '';
        const fullName =
          user.fullName ||
          [firstName, lastName].filter(Boolean).join(' ') ||
          displayName ||
          curr.fullName ||
          '';
        const phone = user.phone || curr.phone || '';
        const parts = fullName.trim().split(/\s+/).filter(Boolean);
        const initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : fullName.slice(0, 2).toUpperCase() || curr.initials || 'VK';

        return {
          ...curr,
          email: userEmail,
          firstName: firstName || curr.firstName,
          lastName: lastName || curr.lastName,
          displayName: displayName || curr.displayName,
          fullName: fullName || curr.fullName,
          phone: phone || curr.phone,
          initials: initials || 'VK',
        };
      });

      await this.syncCustomerSessionData();
      this.persist();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Invalid email or password.')};
    }
  }

  async registerWithCustomerApi(
    dto: CustomerRegisterDto,
  ): Promise<{ok: boolean; emailVerificationRequired?: boolean; error?: string}> {
    try {
      const res = await this.customerApi.register(dto);
      const cleanFirst = dto.first_name.trim();
      const cleanLast = dto.last_name.trim();
      const cleanDisplay = (dto.display_name ?? '').trim();
      const localFullName = [cleanFirst, cleanLast].filter(Boolean).join(' ') || cleanDisplay;
      const cleanPhone = (dto.phone ?? '').trim();

      const parts = localFullName.trim().split(/\s+/).filter(Boolean);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : localFullName.slice(0, 2).toUpperCase() || 'VK';

      this.profile.update((p) => ({
        ...p,
        firstName: cleanFirst,
        lastName: cleanLast,
        displayName: cleanDisplay || p.displayName || localFullName,
        fullName: localFullName,
        email: dto.email.trim(),
        phone: cleanPhone,
        initials: initials || 'VK',
      }));
      const hasSession = this.customerApi.hasLiveSession();
      this.isAuthenticated.set(hasSession);
      if (hasSession) {
        this.persist();
        void this.syncCustomerSessionData();
      }

      return {
        ok: true,
        emailVerificationRequired: res.emailVerificationRequired,
      };
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Could not create account.')};
    }
  }

  async verifyEmailWithCustomerApi(
    email: string,
    token: string,
  ): Promise<{ok: boolean; error?: string}> {
    try {
      await this.customerApi.verifyEmail({email, token});
      if (this.customerApi.hasLiveSession()) {
        this.isAuthenticated.set(true);
        void this.syncCustomerSessionData();
      }
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Invalid verification token.')};
    }
  }

  async resendVerificationEmailWithCustomerApi(
    email: string,
  ): Promise<{ok: boolean; message?: string; error?: string}> {
    try {
      const res = await this.customerApi.resendSignupEmail(email);
      return {ok: true, message: res.message};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Could not resend verification email.')};
    }
  }

  async verifyPhoneWithCustomerApi(
    phone: string,
    token: string,
  ): Promise<{ok: boolean; error?: string}> {
    try {
      await this.customerApi.verifyPhone({phone, token});
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Invalid phone verification code.')};
    }
  }

  async forgotPasswordWithCustomerApi(
    email: string,
  ): Promise<{ok: boolean; message?: string; error?: string}> {
    try {
      const res = await this.customerApi.forgotPassword({email});
      return {
        ok: true,
        message: res.message || 'Password reset instructions have been sent to your email.',
      };
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to send reset instructions.')};
    }
  }

  async resetPasswordWithCustomerApi(
    newPassword: string,
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Sign in with your blimi account to reset password.'};
    }
    try {
      await this.customerApi.resetPassword({newPassword});
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to update password.')};
    }
  }

  private mapBackendAddress(row: CustomerAddressRow): SavedAddress {
    const rawLabel = String(row.label ?? 'Other').toLowerCase();
    const label: SavedAddress['label'] =
      rawLabel === 'home' ? 'Home' : rawLabel === 'work' || rawLabel === 'office' ? 'Work' : 'Other';
    const addressLine = String(
      row.address_line ?? row.formatted_address ?? row.formattedAddress ?? row.street ?? '',
    );
    const parts = addressLine.split(',').map((s) => s.trim()).filter(Boolean);
    const street = String(row.street ?? parts[0] ?? addressLine);
    const area = String(parts[1] ?? row.city ?? '');
    const city = String(row.city ?? (parts.length > 2 ? parts[parts.length - 1] : '') ?? '');
    const parsedLat =
      row.latitude !== null && row.latitude !== undefined && row.latitude !== ''
        ? Number(row.latitude)
        : Number.NaN;
    const parsedLng =
      row.longitude !== null && row.longitude !== undefined && row.longitude !== ''
        ? Number(row.longitude)
        : Number.NaN;
    return {
      id: row.id || row.$id,
      backendAddressId: row.id || row.$id,
      label,
      street,
      area,
      city,
      state: row.state ? String(row.state) : undefined,
      country: row.country ? String(row.country) : 'Nigeria',
      instructions: String(
        row.delivery_instructions ?? row.deliveryInstructions ?? row.landmark ?? '',
      ),
      isDefault: Boolean(row.is_default ?? row.isDefault),
      formattedAddress: addressLine,
      recipientName: row.recipient_name ? String(row.recipient_name) : undefined,
      recipientPhone: row.recipient_phone ? String(row.recipient_phone) : undefined,
      latitude: Number.isFinite(parsedLat) ? parsedLat : undefined,
      longitude: Number.isFinite(parsedLng) ? parsedLng : undefined,
      landmark: typeof row.landmark === 'string' ? row.landmark : undefined,
      geocodingStatus: row.geocoding_status,
      geocodedAt: row.geocoded_at ?? null,
    };
  }

  private mapOrderStatus(status?: string): ServiceRequest['status'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'booked' || s === 'accepted' || s === 'confirmed') return 'accepted';
    if (s === 'cancelled' || s === 'canceled') return 'cancelled';
    return 'open';
  }

  private mapBookingStatus(status?: string): Booking['status'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'completed') return 'completed';
    if (s === 'cancelled' || s === 'canceled') return 'cancelled';
    if (s === 'awaiting_confirmation' || s === 'service_completed' || s === 'ready_for_return') {
      return 'awaiting_confirmation';
    }
    if (s === 'in_progress' || s === 'active' || s === 'started') return 'active';
    return 'upcoming';
  }

  private mapPaymentStatus(status?: string): Booking['paymentStatus'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'paid' || s === 'captured' || s === 'settled') return 'paid';
    if (s === 'reserved' || s === 'authorized') return 'reserved';
    if (s === 'refunded' || s === 'released') return 'refunded';
    if (s === 'failed') return 'failed';
    return 'pending';
  }

  private areaCoords(area: string): {latitude: number; longitude: number} {
    const map: Record<string, {latitude: number; longitude: number}> = {
      'Victoria Island': {latitude: 6.4281, longitude: 3.4219},
      Ikoyi: {latitude: 6.4549, longitude: 3.4346},
      'Lekki Phase 1': {latitude: 6.4474, longitude: 3.4706},
      Yaba: {latitude: 6.5095, longitude: 3.3711},
      Surulere: {latitude: 6.4969, longitude: 3.3552},
      Ikeja: {latitude: 6.6018, longitude: 3.3515},
      'Oniru Estate': {latitude: 6.4265, longitude: 3.4494},
    };
    return map[area] ?? {latitude: 6.4474, longitude: 3.4706};
  }

  private categoryVisuals(slugOrName: string): {icon: string; image: string} {
    const key = slugOrName.toLowerCase();
    if (key.includes('laundry') || key.includes('wash')) {
      return {icon: 'local_laundry_service', image: IMG_LAUNDRY};
    }
    if (key.includes('dry')) {
      return {icon: 'dry_cleaning', image: IMG_LAUNDRY};
    }
    if (key.includes('sofa') || key.includes('upholstery')) {
      return {icon: 'weekend', image: IMG_SOFA};
    }
    if (key.includes('carpet') || key.includes('rug')) {
      return {icon: 'layers', image: IMG_CARPET};
    }
    if (key.includes('mattress') || key.includes('bed')) {
      return {icon: 'bed', image: IMG_CARPET};
    }
    if (key.includes('office') || key.includes('property') || key.includes('commercial')) {
      return {icon: 'business', image: IMG_OFFICE};
    }
    return {icon: 'cleaning_services', image: IMG_CLEANING};
  }

  private isRecordActive(flagA?: boolean, flagB?: boolean): boolean {
    if (flagA === false || flagB === false) return false;
    return true;
  }

  private normalizeImageUrls(rawA: unknown, rawB?: unknown): string[] {
    const candidate = rawA ?? rawB;
    if (Array.isArray(candidate)) {
      return candidate.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
    }
    if (typeof candidate === 'string' && candidate.trim()) {
      const trimmed = candidate.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
          }
        } catch {
          // Not JSON array; treat as comma-separated or single URL
        }
      }
      return trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }

  private extractKeywords(prod: CustomerProductRow): string[] | undefined {
    const raw = [...(prod.keywords ?? []), ...(prod.tags ?? []), ...(prod.search_keywords ?? [])];
    const clean = Array.from(
      new Set(raw.filter((k): k is string => typeof k === 'string' && k.trim().length > 0).map((k) => k.trim())),
    );
    return clean.length > 0 ? clean : undefined;
  }

  private mapBackendCategories(rows: CustomerCategoryRow[]): ServiceCategory[] {
    return rows
      .filter((cat) => this.isRecordActive(cat.is_active, cat.isActive))
      .map((cat) => {
        const slugOrName = String(cat.slug ?? cat.name ?? cat.id);
        const vis = this.categoryVisuals(slugOrName);
        const imgUrl =
          typeof cat.image_url === 'string' && cat.image_url.trim()
            ? cat.image_url.trim()
            : typeof cat.imageUrl === 'string' && cat.imageUrl.trim()
              ? cat.imageUrl.trim()
              : vis.image;
        return {
          id: cat.id,
          slug: typeof cat.slug === 'string' ? cat.slug : undefined,
          name: String(cat.name ?? 'Service'),
          shortDescription: String(cat.description ?? 'Verified professional service'),
          icon: vis.icon,
          image: imgUrl,
          sortOrder:
            typeof cat.sort_order === 'number'
              ? cat.sort_order
              : typeof cat.sortOrder === 'number'
                ? cat.sortOrder
                : undefined,
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }

  private buildSubcategoriesFromBackend(
    categoryRows: CustomerCategoryRow[],
    mappedProducts: ServiceItem[],
  ): ServiceSubcategory[] {
    const byKey = new Map<string, ServiceSubcategory>();

    for (const cat of categoryRows) {
      if (!this.isRecordActive(cat.is_active, cat.isActive)) continue;
      const rawSubs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
      for (const sub of rawSubs) {
        if (!sub || typeof sub !== 'object') continue;
        if (!this.isRecordActive(sub.is_active, sub.isActive)) continue;
        const subId = String(sub.id ?? sub.$id ?? '').trim();
        const subName = String(sub.name ?? '').trim();
        if (!subId && !subName) continue;
        const resolvedId = subId || subName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const key = `${cat.id}::${resolvedId}`;
        const rawImage =
          typeof sub.image_url === 'string' && sub.image_url.trim()
            ? sub.image_url.trim()
            : typeof sub.imageUrl === 'string' && sub.imageUrl.trim()
              ? sub.imageUrl.trim()
              : undefined;
        const rawKeywords = [...(sub.keywords ?? []), ...(sub.tags ?? [])].filter(
          (k): k is string => typeof k === 'string' && k.trim().length > 0,
        );
        byKey.set(key, {
          id: resolvedId,
          categoryId: cat.id,
          slug: typeof sub.slug === 'string' ? sub.slug : undefined,
          name: subName || 'Category',
          shortDescription: typeof sub.description === 'string' ? sub.description : undefined,
          image: rawImage,
          keywords: rawKeywords.length > 0 ? rawKeywords : undefined,
          sortOrder:
            typeof sub.sort_order === 'number'
              ? sub.sort_order
              : typeof sub.sortOrder === 'number'
                ? sub.sortOrder
                : undefined,
        });
      }
    }

    // Ensure any subcategory referenced directly on active products is represented even if omitted from /categories
    for (const item of mappedProducts) {
      if (!item.categoryId || !item.subcategoryId) continue;
      const key = `${item.categoryId}::${item.subcategoryId}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, {
          id: item.subcategoryId,
          categoryId: item.categoryId,
          name: item.subcategoryName ?? 'Items',
          image: item.hasExplicitImage ? item.image : undefined,
        });
      } else if (!existing.image && item.hasExplicitImage && item.image) {
        byKey.set(key, {...existing, image: item.image});
      }
    }

    return Array.from(byKey.values()).sort(
      (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.name.localeCompare(b.name),
    );
  }

  private computeOfferingMinPrices(
    offerings: CustomerServiceOfferingRow[],
  ): Map<string, number> {
    const minByProduct = new Map<string, number>();
    for (const offering of offerings) {
      const pid = offering.product?.id;
      const kobo = offering.unit_price_kobo;
      if (!pid || typeof kobo !== 'number' || kobo <= 0) continue;
      const ngn = Math.round(kobo / 100);
      const prev = minByProduct.get(pid);
      if (prev === undefined || ngn < prev) {
        minByProduct.set(pid, ngn);
      }
    }
    return minByProduct;
  }

  private mapBackendProducts(
    products: CustomerProductRow[],
    minPriceByProduct: ReadonlyMap<string, number>,
  ): ServiceItem[] {
    const seen = new Set<string>();
    const mapped: ServiceItem[] = [];

    for (let idx = 0; idx < products.length; idx++) {
      const prod = products[idx];
      if (!prod?.id || seen.has(prod.id)) continue;
      if (!this.isRecordActive(prod.is_active, prod.isActive)) continue;
      seen.add(prod.id);

      const catKey = String(prod.category?.slug ?? prod.category?.name ?? prod.name ?? '');
      const vis = this.categoryVisuals(catKey);
      const baseNgn =
        typeof prod.base_price_kobo === 'number' && prod.base_price_kobo > 0
          ? Math.round(prod.base_price_kobo / 100)
          : undefined;
      const offeringNgn = minPriceByProduct.get(prod.id);
      const priceNgn = baseNgn ?? offeringNgn;
      const rawOps = prod.supported_operations ?? prod.supportedOperations;
      const supportedOperations = Array.isArray(rawOps) && rawOps.length > 0 ? rawOps : undefined;
      const imageUrls = this.normalizeImageUrls(prod.image_urls, prod.imageUrls);
      const explicitImg = imageUrls[0];
      const subId = prod.subcategory?.id ?? prod.subcategory_id;
      const subName =
        typeof prod.subcategory?.name === 'string' && prod.subcategory.name.trim()
          ? prod.subcategory.name.trim()
          : undefined;

      mapped.push({
        id: prod.id,
        slug: typeof prod.slug === 'string' ? prod.slug : undefined,
        categoryId: prod.category?.id ?? prod.category_id ?? '',
        subcategoryId: subId,
        subcategoryName: subName,
        name: String(prod.name ?? 'blimi Service'),
        shortDescription: String(prod.description ?? 'Verified blimi service'),
        unitLabel: typeof prod.default_unit === 'string' ? prod.default_unit : undefined,
        startingPrice: priceNgn,
        budgetGuidance: priceNgn
          ? {min: priceNgn, max: Math.round(priceNgn * 1.45)}
          : undefined,
        durationEstimate: '2-3 hours',
        image: explicitImg ?? vis.image,
        imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        hasExplicitImage: Boolean(explicitImg),
        keywords: this.extractKeywords(prod),
        popular: idx < 4,
        sortOrder:
          typeof prod.sort_order === 'number'
            ? prod.sort_order
            : typeof prod.sortOrder === 'number'
              ? prod.sortOrder
              : undefined,
        questions: [],
        supportedOperations,
        variationGroup: resolveProductVariationGroup(prod),
        backendProductId: prod.id,
        backendCategoryId: prod.category?.id ?? prod.category_id,
        backendSubcategoryId: subId,
      });
    }

    return mapped.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }

  private savePublicCatalogueCache(
    categories: ServiceCategory[],
    subcategories: ServiceSubcategory[],
    services: ServiceItem[],
  ): void {
    if (typeof localStorage === 'undefined') return;
    if (categories.length === 0 && services.length === 0) return;
    try {
      const snapshot: PublicCatalogueCacheSnapshot = {
        savedAt: Date.now(),
        categories,
        subcategories,
        services,
      };
      localStorage.setItem(PUBLIC_CATALOGUE_CACHE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }

  private loadPublicCatalogueCache(allowExpired = false): PublicCatalogueCacheSnapshot | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(PUBLIC_CATALOGUE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PublicCatalogueCacheSnapshot> | null;
      if (
        !parsed ||
        typeof parsed.savedAt !== 'number' ||
        !Array.isArray(parsed.categories) ||
        !Array.isArray(parsed.services)
      ) {
        return null;
      }
      const age = Date.now() - parsed.savedAt;
      if (!allowExpired && age > CATALOGUE_CACHE_TTL_MS) {
        return null;
      }
      return {
        savedAt: parsed.savedAt,
        categories: parsed.categories,
        subcategories: Array.isArray(parsed.subcategories) ? parsed.subcategories : [],
        services: parsed.services,
      };
    } catch {
      return null;
    }
  }

  private applyOfferingsToProviders(offerings: CustomerServiceOfferingRow[]): void {
    const map = new Map<string, ProviderBrand>();
    for (const offering of offerings) {
      const provId = offering.provider.user_id;
      const prev = map.get(provId);
      const city = offering.provider.base_city || 'Lagos';
      const svcId = offering.product?.id ?? offering.category?.id ?? '';
      const catVisual = this.categoryVisuals(String(offering.category?.name ?? ''));
      const prodImages = this.normalizeImageUrls(offering.product?.image_urls);
      if (prev) {
        if (svcId && !prev.serviceIds.includes(svcId)) {
          map.set(provId, {...prev, serviceIds: [...prev.serviceIds, svcId]});
        }
      } else {
        const brand = offering.provider.public_brand_name || 'Provider';
        const initials = brand
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? '')
          .join('');
        map.set(provId, {
          id: provId,
          name: brand,
          initials: initials || 'VP',
          brandTint: '#FEF6D8',
          phone: '',
          dispatchContactName: `${brand} Dispatch`,
          facilityAddress: {street: city, area: city, city},
          verified: offering.provider.verification_status === 'verified',
          rating: Number(offering.provider.rating_avg ?? 0),
          reviewCount: 0,
          mainCategoryId: offering.category?.id ?? '',
          mainCategoryName: offering.category?.name ? String(offering.category.name) : 'Service',
          serviceIds: svcId ? [svcId] : [],
          operatingAreas: [city],
          distanceByArea: {},
          about: offering.product?.description
            ? String(offering.product.description)
            : 'Verified blimi service provider.',
          availability: 'Available',
          coverImage: prodImages[0] ?? catVisual.image,
          portfolioImages: [],
          reviews: [],
        });
      }
    }
    this.providers.set(Array.from(map.values()));
  }

  private async fetchAllProductPages(initialPage1?: {
    items: CustomerProductRow[];
    pagination: {page: number; limit: number; total: number; totalPages: number};
  }): Promise<CustomerProductRow[]> {
    const first = initialPage1 ?? (await this.customerApi.listProducts({page: 1, limit: 100}));
    const allItems = [...(first.items ?? [])];
    const totalPages = first.pagination?.totalPages ?? 1;
    if (totalPages > 1) {
      const pagePromises = [];
      for (let page = 2; page <= Math.min(totalPages, 10); page++) {
        pagePromises.push(this.customerApi.listProducts({page, limit: 100}));
      }
      const extraPages = await Promise.allSettled(pagePromises);
      for (const res of extraPages) {
        if (res.status === 'fulfilled' && Array.isArray(res.value.items)) {
          allItems.push(...res.value.items);
        }
      }
    }
    return allItems;
  }

  async ensureCatalogueLoaded(force = false): Promise<void> {
    if (!force && this.categories().length > 0 && this.services().length > 0) {
      this.catalogueStatus.set('ready');
      this.catalogueError.set(null);
      return;
    }

    if (!force) {
      const freshCache = this.loadPublicCatalogueCache(false);
      if (freshCache && freshCache.categories.length > 0 && freshCache.services.length > 0) {
        this.categories.set(freshCache.categories);
        this.subcategories.set(freshCache.subcategories);
        this.services.set(freshCache.services);
        this.catalogueStatus.set('ready');
        this.catalogueError.set(null);
        this.catalogueUsingCache.set(false);
        return;
      }
    }

    if (!this.customerApi.hasLiveSession()) {
      return;
    }
    if (this.catalogueLoadPromise) {
      return this.catalogueLoadPromise;
    }

    this.catalogueStatus.set('loading');
    this.catalogueError.set(null);

    this.catalogueLoadPromise = (async () => {
      try {
        const [categoriesRes, productsRes, servicesRes] = await Promise.allSettled([
          this.customerApi.listCategories(),
          this.fetchAllProductPages(),
          this.customerApi.discoverServices(),
        ]);

        const minPrices =
          servicesRes.status === 'fulfilled'
            ? this.computeOfferingMinPrices(servicesRes.value)
            : new Map<string, number>();
        this.minPriceByProductCache = minPrices;

        const mappedCategories =
          categoriesRes.status === 'fulfilled'
            ? this.mapBackendCategories(categoriesRes.value)
            : this.categories();
        if (categoriesRes.status === 'fulfilled') {
          this.categories.set(mappedCategories);
        }

        const mappedProducts =
          productsRes.status === 'fulfilled'
            ? this.mapBackendProducts(productsRes.value, minPrices)
            : this.services();
        if (productsRes.status === 'fulfilled') {
          this.services.set(mappedProducts);
        }

        if (categoriesRes.status === 'fulfilled' || productsRes.status === 'fulfilled') {
          const catRows = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];
          const builtSubs =
            catRows.length > 0
              ? this.buildSubcategoriesFromBackend(catRows, mappedProducts)
              : this.subcategories();
          if (catRows.length > 0 || builtSubs.length > 0) {
            this.subcategories.set(builtSubs);
          }
          this.savePublicCatalogueCache(mappedCategories, this.subcategories(), mappedProducts);
          this.catalogueUsingCache.set(false);
        }

        if (servicesRes.status === 'fulfilled') {
          this.applyOfferingsToProviders(servicesRes.value);
        }

        if (categoriesRes.status === 'rejected' && productsRes.status === 'rejected') {
          const fallbackCache = this.loadPublicCatalogueCache(true);
          if (fallbackCache && fallbackCache.services.length > 0) {
            this.categories.set(fallbackCache.categories);
            this.subcategories.set(fallbackCache.subcategories);
            this.services.set(fallbackCache.services);
            this.catalogueUsingCache.set(true);
            this.catalogueStatus.set('ready');
            this.catalogueError.set('Showing saved catalogue while offline.');
            return;
          }
          this.catalogueStatus.set('error');
          this.catalogueError.set(
            formatApiErrorMessage(
              categoriesRes.reason ?? productsRes.reason,
              'Could not load service catalogue. Check your connection and try again.',
            ),
          );
          return;
        }

        this.catalogueStatus.set('ready');
      } catch (err: unknown) {
        const fallbackCache = this.loadPublicCatalogueCache(true);
        if (fallbackCache && fallbackCache.services.length > 0) {
          this.categories.set(fallbackCache.categories);
          this.subcategories.set(fallbackCache.subcategories);
          this.services.set(fallbackCache.services);
          this.catalogueUsingCache.set(true);
          this.catalogueStatus.set('ready');
          this.catalogueError.set('Showing saved catalogue while offline.');
          return;
        }
        this.catalogueStatus.set('error');
        this.catalogueError.set(
          formatApiErrorMessage(err, 'Unable to load service catalogue.'),
        );
      } finally {
        this.catalogueLoadPromise = null;
      }
    })();

    return this.catalogueLoadPromise;
  }

  async searchCatalogueProducts(categoryId: string, rawQuery: string): Promise<ServiceItem[]> {
    const clean = rawQuery.trim();
    const localMatches = this.services().filter(
      (s) => (!categoryId || s.categoryId === categoryId) && matchesCatalogueSearchQuery(s, clean),
    );
    if (!clean || !this.customerApi.hasLiveSession() || this.isOffline()) {
      return localMatches;
    }

    try {
      const res = await this.customerApi.listProducts({
        categoryId: categoryId || undefined,
        search: clean,
        page: 1,
        limit: 50,
      });
      const remoteMapped = this.mapBackendProducts(res.items ?? [], this.minPriceByProductCache);
      if (remoteMapped.length > 0) {
        // Merge any newly returned active backend products into in-memory store
        this.services.update((curr) => {
          const byId = new Map(curr.map((item) => [item.id, item]));
          for (const item of remoteMapped) {
            byId.set(item.id, item);
          }
          return Array.from(byId.values());
        });
      }
      const mergedMatches = new Map<string, ServiceItem>();
      for (const item of remoteMapped) {
        mergedMatches.set(item.id, item);
      }
      for (const item of localMatches) {
        if (!mergedMatches.has(item.id)) {
          mergedMatches.set(item.id, item);
        }
      }
      return Array.from(mergedMatches.values());
    } catch {
      return localMatches;
    }
  }

  async syncCustomerSessionData(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    if (this.sessionSyncPromise) return this.sessionSyncPromise;

    this.sessionSyncPromise = this.runSyncCustomerSessionData().finally(() => {
      this.sessionSyncPromise = null;
    });
    return this.sessionSyncPromise;
  }

  async retrySyncCustomerData(): Promise<void> {
    await this.syncCustomerSessionData();
  }

  async refreshProfile(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.profileStatus.set('loading');
    this.profileError.set(null);
    try {
      const [meRes, profileRes] = await Promise.allSettled([
        this.customerApi.me(),
        this.customerApi.getProfile(),
      ]);
      if (profileRes.status === 'fulfilled') {
        this.applyBackendProfile(profileRes.value, meRes.status === 'fulfilled' ? meRes.value : undefined);
        this.profileStatus.set('ready');
      } else {
        this.profileStatus.set('error');
        this.profileError.set(formatApiErrorMessage(profileRes.reason, 'Could not load your profile.'));
      }
    } catch (err: unknown) {
      this.profileStatus.set('error');
      this.profileError.set(formatApiErrorMessage(err, 'Could not load your profile.'));
    }
  }

  async refreshAddresses(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.addressesStatus.set('loading');
    this.addressesError.set(null);
    try {
      const rows = await this.customerApi.listAddresses();
      this.applyBackendAddresses(rows);
      this.addressesStatus.set('ready');
      this.persist();
    } catch (err: unknown) {
      this.addressesStatus.set('error');
      this.addressesError.set(formatApiErrorMessage(err, 'Could not load saved addresses.'));
    }
  }

  async refreshBookings(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.bookingsStatus.set('loading');
    this.bookingsError.set(null);
    try {
      const rows = await this.customerApi.listBookings();
      const fallbackAddr = this.buildFallbackAddress();
      const liveBookings: Booking[] = rows.map((bk) =>
        this.mapBackendBookingToModel(bk, fallbackAddr),
      );
      this.bookings.set(liveBookings);
      this.syncActiveBookingReference(liveBookings);
      this.bookingsStatus.set('ready');
      this.persist();
    } catch (err: unknown) {
      this.bookingsStatus.set('error');
      this.bookingsError.set(formatApiErrorMessage(err, 'Could not load your bookings.'));
    }
  }

  async refreshNotifications(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.notificationsStatus.set('loading');
    this.notificationsError.set(null);
    try {
      const rows = await this.customerApi.listNotifications();
      this.applyBackendNotifications(rows);
      this.notificationsStatus.set('ready');
    } catch (err: unknown) {
      this.notificationsStatus.set('error');
      this.notificationsError.set(formatApiErrorMessage(err, 'Could not load notifications.'));
    }
  }

  private applyBackendProfile(
    rawProfileValue: unknown,
    me?: {email?: unknown; phone?: string | null},
  ): void {
    const rawProfile = (rawProfileValue ?? {}) as Record<string, unknown>;
    const p = (
      rawProfile['data'] && typeof rawProfile['data'] === 'object'
        ? rawProfile['data']
        : rawProfile['profile'] && typeof rawProfile['profile'] === 'object'
          ? rawProfile['profile']
          : rawProfile
    ) as GETCustomerProfileResponse;

    const meEmail = me && typeof me.email === 'string' ? me.email : undefined;
    const current = this.profile();
    const authUser = this.customerApi.authUser();
    const firstName = p.first_name || current.firstName || authUser?.firstName || '';
    const lastName = p.last_name || current.lastName || authUser?.lastName || '';
    const displayName = p.display_name || current.displayName || authUser?.displayName || '';
    const fullName = String(
      p.full_name ||
        [firstName, lastName].filter(Boolean).join(' ') ||
        displayName ||
        current.fullName ||
        '',
    ).trim();

    const parts = fullName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase() || current.initials || 'VK';

    this.profile.update((curr) => ({
      ...curr,
      firstName: firstName || curr.firstName,
      lastName: lastName || curr.lastName,
      displayName: displayName || curr.displayName,
      fullName: fullName || curr.fullName,
      initials: initials || curr.initials || 'VK',
      email: p.email || meEmail || curr.email,
      phone: p.phone || me?.phone || curr.phone,
      photoUrl: p.profile_url ?? p.avatar_url ?? curr.photoUrl,
    }));
  }

  private applyBackendAddresses(rows: CustomerAddressRow[]): void {
    const mapped = rows.map((row) => this.mapBackendAddress(row));
    this.addresses.set(mapped);
    const currentActiveId = this.activeAddressId();
    const stillValid = currentActiveId
      ? mapped.find((a) => a.id === currentActiveId)
      : undefined;
    const resolved = stillValid ?? mapped.find((a) => a.isDefault) ?? mapped[0];
    if (resolved) {
      this.activeAddressId.set(resolved.id);
      this.bookingDraft.update((d) => ({...d, addressId: d.addressId || resolved.id}));
    } else {
      this.activeAddressId.set('');
    }
  }

  private applyBackendNotifications(
    rows: {
      id: string;
      category?: string;
      title?: string;
      body?: string;
      message?: string;
      created_at?: string;
      is_read?: boolean;
      read?: boolean;
      action_url?: string;
    }[],
  ): void {
    const liveNotifs: ActivityNotification[] = rows.map((n) => ({
      id: n.id,
      category:
        n.category === 'offers' || n.category === 'payments' || n.category === 'bookings'
          ? n.category
          : 'updates',
      title: String(n.title ?? 'Update'),
      description: String(n.body ?? n.message ?? ''),
      timestamp: n.created_at ? n.created_at.slice(0, 10) : '',
      read: Boolean(n.is_read ?? n.read),
      route: n.action_url || '/bookings',
    }));
    this.notifications.set(liveNotifs);
  }

  private buildFallbackAddress(): SavedAddress {
    return (
      this.activeAddress() ?? {
        id: 'addr-order',
        label: 'Other',
        street: 'Service location',
        area: '',
        city: '',
        instructions: '',
        isDefault: false,
      }
    );
  }

  private syncActiveBookingReference(list: Booking[]): void {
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

  private async runSyncCustomerSessionData(): Promise<void> {
    this.sessionSyncStatus.set('loading');
    this.sessionSyncError.set(null);
    this.profileStatus.set('loading');
    this.profileError.set(null);
    this.addressesStatus.set('loading');
    this.addressesError.set(null);
    this.bookingsStatus.set('loading');
    this.bookingsError.set(null);
    this.notificationsStatus.set('loading');
    this.notificationsError.set(null);
    this.catalogueStatus.set('loading');
    this.catalogueError.set(null);

    const [
      meRes,
      profileRes,
      addressesRes,
      categoriesRes,
      productsRes,
      servicesRes,
      ordersRes,
      bookingsRes,
      notificationsRes,
      reviewsRes,
    ] = await Promise.allSettled([
      this.customerApi.me(),
      this.customerApi.getProfile(),
      this.customerApi.listAddresses(),
      this.customerApi.listCategories(),
      this.customerApi.listProducts({page: 1, limit: 100}),
      this.customerApi.discoverServices(),
      this.customerApi.listOrders(),
      this.customerApi.listBookings(),
      this.customerApi.listNotifications(),
      this.customerApi.listReviews(),
    ]);

    if (profileRes.status === 'fulfilled') {
      this.applyBackendProfile(
        profileRes.value,
        meRes.status === 'fulfilled' ? meRes.value : undefined,
      );
      this.profileStatus.set('ready');
      this.persist();
    } else if (meRes.status === 'fulfilled') {
      const me = meRes.value;
      const meEmail = typeof me.email === 'string' ? me.email : '';
      if (meEmail) {
        this.profile.update((curr) => ({
          ...curr,
          email: curr.email || meEmail,
          phone: me.phone || curr.phone,
        }));
        this.persist();
      }
      this.profileStatus.set('error');
      this.profileError.set(
        formatApiErrorMessage(profileRes.reason, 'Could not refresh your profile.'),
      );
    } else {
      this.profileStatus.set('error');
      this.profileError.set(
        formatApiErrorMessage(profileRes.reason, 'Could not load your profile.'),
      );
    }

    if (addressesRes.status === 'fulfilled') {
      this.applyBackendAddresses(addressesRes.value);
      this.addressesStatus.set('ready');
    } else {
      this.addressesStatus.set('error');
      this.addressesError.set(
        formatApiErrorMessage(addressesRes.reason, 'Could not load saved addresses.'),
      );
    }

    const mappedCategories =
      categoriesRes.status === 'fulfilled'
        ? this.mapBackendCategories(categoriesRes.value)
        : this.categories();
    if (categoriesRes.status === 'fulfilled') {
      this.categories.set(mappedCategories);
    }

    const minPrices =
      servicesRes.status === 'fulfilled'
        ? this.computeOfferingMinPrices(servicesRes.value)
        : new Map<string, number>();
    this.minPriceByProductCache = minPrices;

    let mappedServices = this.services();
    if (productsRes.status === 'fulfilled') {
      const allProducts = await this.fetchAllProductPages(productsRes.value);
      mappedServices = this.mapBackendProducts(allProducts, minPrices);
      this.services.set(mappedServices);

      const popTerms = Array.from(
        new Set([
          ...mappedCategories.slice(0, 3).map((c) => c.name),
          ...mappedServices.slice(0, 4).map((s) => s.name),
        ]),
      ).slice(0, 6);
      this.popularSearches.set(popTerms);
    }

    if (categoriesRes.status === 'fulfilled' || productsRes.status === 'fulfilled') {
      const catRows = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];
      const builtSubs =
        catRows.length > 0
          ? this.buildSubcategoriesFromBackend(catRows, mappedServices)
          : this.subcategories();
      if (catRows.length > 0 || builtSubs.length > 0) {
        this.subcategories.set(builtSubs);
      }
      this.savePublicCatalogueCache(mappedCategories, this.subcategories(), mappedServices);
      this.catalogueUsingCache.set(false);
    }

    if (categoriesRes.status === 'rejected' && productsRes.status === 'rejected') {
      const fallbackCache = this.loadPublicCatalogueCache(true);
      if (fallbackCache && fallbackCache.services.length > 0) {
        this.categories.set(fallbackCache.categories);
        this.subcategories.set(fallbackCache.subcategories);
        this.services.set(fallbackCache.services);
        this.catalogueUsingCache.set(true);
        this.catalogueStatus.set('ready');
        this.catalogueError.set('Showing saved catalogue while offline.');
      } else {
        this.catalogueStatus.set('error');
        this.catalogueError.set(
          formatApiErrorMessage(
            categoriesRes.reason ?? productsRes.reason,
            'Could not load service catalogue.',
          ),
        );
      }
    } else {
      this.catalogueStatus.set('ready');
    }

    if (servicesRes.status === 'fulfilled') {
      this.applyOfferingsToProviders(servicesRes.value);
    }

    const fallbackAddr: SavedAddress = this.activeAddress() ?? {
      id: 'addr-order',
      label: 'Other',
      street: 'Service location',
      area: 'Lagos',
      city: 'Lagos',
      instructions: '',
      isDefault: false,
    };

    if (ordersRes.status === 'fulfilled') {
      const liveOrders: ServiceRequest[] = ordersRes.value.map((ord) => ({
        id: ord.id,
        backendOrderId: ord.id,
        reference: String(ord.order_reference ?? ord.id),
        categoryId: String(ord.category?.id ?? ord.category_id ?? ''),
        serviceId: String(ord.items?.[0]?.['product_id'] ?? ''),
        serviceName: String(ord.category?.name ?? 'Service Request'),
        bookingMode: 'book',
        answers: {
          pickupDelivery: Boolean(ord.requires_pickup ?? false),
        },
        additionalDetails: String(ord.additional_instructions ?? ''),
        specialInstructions: '',
        photos: [],
        address: {
          ...fallbackAddr,
          formattedAddress: ord.formatted_address,
          street: String(ord.formatted_address ?? fallbackAddr.street),
        },
        scheduledDate: String(ord.preferred_date ?? ''),
        scheduledSlot: String(ord.preferred_time ?? ''),
        flexibleSchedule: false,
        budgetAmount: 0,
        createdAt: ord.created_at ? ord.created_at.slice(0, 10) : '',
        status: this.mapOrderStatus(ord.status),
      }));
      this.requests.set(liveOrders);
    }

    if (bookingsRes.status === 'fulfilled') {
      const liveBookings: Booking[] = bookingsRes.value.map((bk) =>
        this.mapBackendBookingToModel(bk, fallbackAddr),
      );
      this.bookings.set(liveBookings);
      this.syncActiveBookingReference(liveBookings);
      this.bookingsStatus.set('ready');
    } else {
      this.bookingsStatus.set('error');
      this.bookingsError.set(
        formatApiErrorMessage(bookingsRes.reason, 'Could not load your bookings.'),
      );
    }

    // Also hydrate wallet balance/transactions/refunds from backend
    void this.syncWalletFromBackend();

    if (notificationsRes.status === 'fulfilled') {
      this.applyBackendNotifications(notificationsRes.value);
      this.notificationsStatus.set('ready');
    } else {
      this.notificationsStatus.set('error');
      this.notificationsError.set(
        formatApiErrorMessage(notificationsRes.reason, 'Could not load notifications.'),
      );
    }

    if (reviewsRes.status === 'fulfilled') {
      const liveReviews: ProviderReview[] = reviewsRes.value.map((r) => ({
        id: r.id,
        backendReviewId: r.id,
        authorName: this.profile().fullName,
        rating: Number(r.rating ?? 5),
        comment: String(r.comment ?? ''),
        dateLabel: r.created_at ? r.created_at.slice(0, 10) : '',
        serviceName: String(r.service_name ?? r.provider?.public_brand_name ?? 'Service'),
      }));
      this.myReviews.set(liveReviews);
    }

    const firstSvc = this.services()[0];
    if (firstSvc && !this.bookingDraft().serviceId) {
      this.bookingDraft.update((d) => ({
        ...d,
        categoryId: firstSvc.categoryId,
        serviceId: firstSvc.id,
        budgetAmount: firstSvc.startingPrice ?? d.budgetAmount,
      }));
    }

    const failedCritical =
      profileRes.status === 'rejected' &&
      addressesRes.status === 'rejected' &&
      bookingsRes.status === 'rejected' &&
      categoriesRes.status === 'rejected';
    if (failedCritical) {
      this.sessionSyncStatus.set('error');
      this.sessionSyncError.set(
        this.isOffline()
          ? 'You appear to be offline. Reconnect and tap retry to refresh your account.'
          : formatApiErrorMessage(
              profileRes.reason ?? addressesRes.reason ?? bookingsRes.reason,
              'We could not reach the server right now. Please try again.',
            ),
      );
    } else {
      this.sessionSyncStatus.set('ready');
      this.sessionSyncError.set(null);
    }

    this.liveApiSynced.set(true);
    this.persist();
  }

  async hydratePublicProvider(providerId: string): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    try {
      const p = await this.customerApi.getPublicProvider(providerId);
      const brand = p.public_brand_name || p.display_name || 'blimi Provider';
      const initials = brand
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('');
      const serviceIds = (p.product_prices?.length ? p.product_prices : p.services).map(
        (s) => s.product_id || s.id,
      );
      this.providers.update((list) => {
        const exists = list.some((item) => item.id === p.user_id);
        const updated: ProviderBrand = {
          id: p.user_id,
          name: brand,
          initials: initials || 'VP',
          brandTint: '#FEF6D8',
          phone: '+234 800 000 0000',
          dispatchContactName: `${brand} Dispatch`,
          facilityAddress: {
            street: p.base_city || 'Lagos',
            area: p.base_city || 'Victoria Island',
            city: p.base_state || 'Lagos',
          },
          verified: p.verification_status === 'verified',
          rating: Number(p.rating_avg || 4.8),
          reviewCount: Number(p.review_count || 0),
          mainCategoryId: p.product_prices?.[0]?.category_id ?? 'home-cleaning',
          mainCategoryName: p.product_prices?.[0]?.product_name ?? 'Service specialist',
          serviceIds: serviceIds.length ? serviceIds : ['standard-home-clean'],
          operatingAreas: [p.base_city || 'Victoria Island', 'Ikoyi', 'Lekki Phase 1'],
          distanceByArea: {[p.base_city || 'Victoria Island']: 2.2},
          about: p.description || 'Verified blimi specialist.',
          availability: p.is_available ? 'Available today' : 'Scheduled slots only',
          coverImage: p.company_logo_url || p.avatar_url || IMG_CLEANING,
          portfolioImages: [],
          reviews: [],
        };
        return exists
          ? list.map((item) => (item.id === p.user_id ? {...item, ...updated} : item))
          : [updated, ...list];
      });
    } catch {
      // Keep local provider profile if not on backend
    }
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

  async logout(): Promise<void> {
    if (this.customerApi.hasLiveSession()) {
      await this.customerApi.logout().catch(() => undefined);
    }
    this.liveApiSynced.set(false);
    this.isAuthenticated.set(false);
    this.profile.set(createEmptyProfile());
    this.addresses.set([]);
    this.activeAddressId.set('');
    this.activeBookingReference.set('');
    this.categories.set([]);
    this.subcategories.set([]);
    this.services.set([]);
    this.providers.set([]);
    this.minPriceByProductCache.clear();
    this.requests.set([]);
    this.offers.set([]);
    this.bookings.set([]);
    this.paymentMethods.set([]);
    this.transactions.set([]);
    this.notifications.set([]);
    this.tickets.set([]);
    this.myReviews.set([]);
    this.chatMessages.set({});
    this.popularSearches.set([]);
    this.walletAvailableBalance.set(0);
    this.walletReservedBalance.set(0);
    this.walletReservations.set([]);
    this.walletSettlements.set([]);
    this.catalogueStatus.set('idle');
    this.catalogueError.set(null);
    this.catalogueUsingCache.set(false);
    this.sessionSyncStatus.set('idle');
    this.sessionSyncError.set(null);
    this.profileStatus.set('idle');
    this.profileError.set(null);
    this.addressesStatus.set('idle');
    this.addressesError.set(null);
    this.bookingsStatus.set('idle');
    this.bookingsError.set(null);
    this.notificationsStatus.set('idle');
    this.notificationsError.set(null);
    this.bookingDraft.set(createEmptyDraft());
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        localStorage.removeItem(ACTIVE_ADDRESS_STORAGE_KEY);
        localStorage.removeItem(ACTIVE_BOOKING_REF_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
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
      latitude: addr.latitude,
      longitude: addr.longitude,
      formattedAddress: addr.formattedAddress ?? `${addr.street}, ${addr.area}, ${addr.city}`,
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

  async addAddressWithCustomerApi(
    addr: Omit<SavedAddress, 'id'>,
  ): Promise<{ok: boolean; address: SavedAddress; error?: string}> {
    const addressLine = (
      addr.formattedAddress?.trim() ||
      [addr.street, addr.area].filter(Boolean).join(', ') ||
      addr.street
    ).trim();
    const prof = this.profile();
    const recipientName =
      addr.recipientName?.trim() ||
      prof.fullName?.trim() ||
      [prof.firstName, prof.lastName].filter(Boolean).join(' ').trim() ||
      prof.displayName?.trim() ||
      undefined;
    const recipientPhone = addr.recipientPhone?.trim() || prof.phone?.trim() || undefined;
    const hasCoords =
      typeof addr.latitude === 'number' &&
      Number.isFinite(addr.latitude) &&
      typeof addr.longitude === 'number' &&
      Number.isFinite(addr.longitude);

    const dto: CreateAddressDto = {
      label: addr.label,
      recipientName,
      recipientPhone,
      addressLine,
      formattedAddress: addressLine,
      street: addr.street,
      city: addr.city || undefined,
      state: addr.state || undefined,
      country: addr.country || 'Nigeria',
      latitude: hasCoords ? addr.latitude : null,
      longitude: hasCoords ? addr.longitude : null,
      landmark: (addr.landmark ?? addr.instructions ?? '').trim() || undefined,
      geocodingStatus: hasCoords ? 'verified' : 'unverified',
      isDefault: addr.isDefault,
    };
    try {
      const created = await this.customerApi.createAddress(dto);
      const mapped = this.mapBackendAddress(created);
      this.addresses.update((list) => [
        ...(mapped.isDefault ? list.map((a) => ({...a, isDefault: false})) : list),
        mapped,
      ]);
      if (mapped.isDefault || !this.activeAddressId()) {
        this.activeAddressId.set(mapped.id);
      }
      this.addressesStatus.set('ready');
      this.addressesError.set(null);
      this.persist();
      return {ok: true, address: mapped};
    } catch (err: unknown) {
      return {ok: false, address: {...addr, id: 'unsaved'}, error: formatApiErrorMessage(err)};
    }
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

  async updateAddressWithCustomerApi(
    updated: SavedAddress,
  ): Promise<{ok: boolean; error?: string}> {
    const targetId = updated.backendAddressId || updated.id;
    if (!targetId) {
      return {ok: false, error: 'This address is not linked to your account. Refresh your saved addresses and try again.'};
    }
    const addressLine = (
      updated.formattedAddress?.trim() ||
      [updated.street, updated.area].filter(Boolean).join(', ') ||
      updated.street
    ).trim();
    const hasCoords =
      typeof updated.latitude === 'number' &&
      Number.isFinite(updated.latitude) &&
      typeof updated.longitude === 'number' &&
      Number.isFinite(updated.longitude);
    const dto: UpdateAddressDto = {
      label: updated.label,
      recipientName: updated.recipientName?.trim() || undefined,
      recipientPhone: updated.recipientPhone?.trim() || undefined,
      addressLine,
      formattedAddress: addressLine,
      street: updated.street,
      city: updated.city || undefined,
      state: updated.state || undefined,
      country: updated.country || 'Nigeria',
      latitude: hasCoords ? updated.latitude : null,
      longitude: hasCoords ? updated.longitude : null,
      landmark: (updated.landmark ?? updated.instructions ?? '').trim() || undefined,
      geocodingStatus: hasCoords ? 'verified' : 'unverified',
      isDefault: updated.isDefault,
    };
    try {
      const saved = await this.customerApi.updateAddress(targetId, dto);
      this.updateAddress(this.mapBackendAddress(saved));
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  async deleteAddress(addressId: string): Promise<{ok: boolean; error?: string}> {
    const existing = this.addresses().find((a) => a.id === addressId);
    const targetId = existing?.backendAddressId || addressId;
    if (!targetId) {
      return {ok: false, error: 'This address is not linked to your account. Refresh and try again.'};
    }
    try {
      await this.customerApi.deleteAddress(targetId);
      this.addresses.update((list) => list.filter((a) => a.id !== addressId));
      if (this.activeAddressId() === addressId) {
        const fallback = this.addresses().find((a) => a.isDefault) ?? this.addresses()[0];
        this.activeAddressId.set(fallback?.id ?? '');
      }
      this.persist();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  async setDefaultAddress(addressId: string): Promise<{ok: boolean; error?: string}> {
    const target = this.addresses().find((a) => a.id === addressId);
    const targetId = target?.backendAddressId || addressId;
    if (!targetId) {
      return {ok: false, error: 'This address is not linked to your account. Refresh and try again.'};
    }
    try {
      await this.customerApi.updateAddress(targetId, {isDefault: true});
      this.addresses.update((list) =>
        list.map((a) => ({...a, isDefault: a.id === addressId})),
      );
      this.activeAddressId.set(addressId);
      this.persist();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  matchServiceFromDescription(description: string): {
    categoryId: string;
    serviceId: string;
    categoryName: string;
    serviceName: string;
    matched: boolean;
  } {
    const q = description.toLowerCase().trim();
    const allServices = this.services();
    const allCategories = this.categories();
    const fallbackService = allServices[0];
    const fallbackCategory =
      (fallbackService ? this.getCategory(fallbackService.categoryId) : undefined) ?? allCategories[0];

    if (!fallbackService && !fallbackCategory) {
      return {
        categoryId: '',
        serviceId: '',
        categoryName: 'Service',
        serviceName: 'Custom request',
        matched: false,
      };
    }

    if (!q) {
      return {
        categoryId: fallbackService?.categoryId ?? fallbackCategory?.id ?? '',
        serviceId: fallbackService?.id ?? '',
        categoryName: fallbackCategory?.name ?? 'Service',
        serviceName: fallbackService?.name ?? fallbackCategory?.name ?? 'Service',
        matched: false,
      };
    }

    const words = q.split(/\s+/).filter((w) => w.length >= 3);
    let bestService: ServiceItem | undefined;
    let bestScore = 0;

    for (const svc of allServices) {
      let score = 0;
      const hay = `${svc.name} ${svc.shortDescription}`.toLowerCase();
      for (const w of words) {
        if (hay.includes(w)) {
          score += 2;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestService = svc;
      }
    }

    if (bestService) {
      const cat = this.getCategory(bestService.categoryId);
      return {
        categoryId: bestService.categoryId,
        serviceId: bestService.id,
        categoryName: cat?.name ?? fallbackCategory?.name ?? 'Service',
        serviceName: bestService.name,
        matched: true,
      };
    }

    let bestCat: ServiceCategory | undefined;
    let bestCatScore = 0;
    for (const cat of allCategories) {
      let score = 0;
      const hay = `${cat.name} ${cat.shortDescription}`.toLowerCase();
      for (const w of words) {
        if (hay.includes(w)) score += 2;
      }
      if (score > bestCatScore) {
        bestCatScore = score;
        bestCat = cat;
      }
    }

    if (bestCat) {
      const catSvc = allServices.find((s) => s.categoryId === bestCat!.id) ?? fallbackService;
      return {
        categoryId: bestCat.id,
        serviceId: catSvc?.id ?? '',
        categoryName: bestCat.name,
        serviceName: catSvc?.name ?? bestCat.name,
        matched: true,
      };
    }

    return {
      categoryId: fallbackService?.categoryId ?? fallbackCategory?.id ?? '',
      serviceId: fallbackService?.id ?? '',
      categoryName: fallbackCategory?.name ?? 'Service',
      serviceName: fallbackService?.name ?? fallbackCategory?.name ?? 'Service',
      matched: false,
    };
  }

  getDraftItems(categoryId?: string): SelectedOrderItem[] {
    const d = this.bookingDraft();
    const catId = categoryId ?? d.categoryId;
    return d.selectedItemsByCategory[catId] ?? [];
  }

  private updateCategoryItemsInDraft(
    categoryId: string,
    updater: (items: SelectedOrderItem[]) => SelectedOrderItem[],
  ): void {
    this.bookingDraft.update((current) => {
      const existing = current.selectedItemsByCategory[categoryId] ?? [];
      const nextList = updater(existing).filter((item) => item.quantity > 0);
      return {
        ...current,
        selectedItemsByCategory: {
          ...current.selectedItemsByCategory,
          [categoryId]: nextList,
        },
      };
    });
    this.persist();
  }

  setDraftItemQuantity(
    service: ServiceItem,
    rawQuantity: number,
    serviceOperation?: ServiceOperation,
    meta?: {
      genderGroup?: LaundryGenderGroup;
      serviceOptionSlug?: string;
      serviceGroupLabel?: string;
    },
  ): void {
    const cleanQty = sanitizeItemQuantity(rawQuantity);
    const categoryId = service.categoryId || this.bookingDraft().categoryId;
    const productId = service.backendProductId ?? service.id;
    const matches = (i: SelectedOrderItem) =>
      i.serviceId === service.id &&
      (!meta?.genderGroup || (i.genderGroup ?? 'shared') === meta.genderGroup) &&
      (!meta?.serviceOptionSlug || (i.serviceOptionSlug ?? '') === meta.serviceOptionSlug);

    this.updateCategoryItemsInDraft(categoryId, (items) => {
      if (cleanQty <= 0) {
        return items.filter((i) => !matches(i));
      }
      const existing = items.find(matches);
      if (existing) {
        return items.map((i) =>
          matches(i)
            ? {
                ...i,
                quantity: cleanQty,
                serviceOperation: serviceOperation ?? i.serviceOperation,
                genderGroup: meta?.genderGroup ?? i.genderGroup,
                serviceOptionSlug: meta?.serviceOptionSlug ?? i.serviceOptionSlug,
                serviceGroupLabel: meta?.serviceGroupLabel ?? i.serviceGroupLabel,
              }
            : i,
        );
      }
      const defaultOp =
        serviceOperation ??
        (service.supportedOperations?.length ? service.supportedOperations[0] : undefined);
      return [
        ...items,
        {
          serviceId: service.id,
          productId,
          categoryId,
          subcategoryId: service.backendSubcategoryId ?? service.subcategoryId,
          subcategoryName: service.subcategoryName,
          productName: service.name,
          unitLabel: service.unitLabel,
          estimatedUnitPrice: service.startingPrice,
          serviceOperation: defaultOp,
          quantity: cleanQty,
          variationQuantities: {},
          ...(meta?.genderGroup ? {genderGroup: meta.genderGroup} : {}),
          ...(meta?.serviceOptionSlug ? {serviceOptionSlug: meta.serviceOptionSlug} : {}),
          ...(meta?.serviceGroupLabel ? {serviceGroupLabel: meta.serviceGroupLabel} : {}),
        },
      ];
    });
  }

  setDraftItemVariationQuantity(
    service: ServiceItem,
    optionId: string,
    rawQuantity: number,
    serviceOperation?: ServiceOperation,
    meta?: {
      genderGroup?: LaundryGenderGroup;
      serviceOptionSlug?: string;
      serviceGroupLabel?: string;
    },
  ): void {
    const cleanQty = sanitizeItemQuantity(rawQuantity);
    const categoryId = service.categoryId || this.bookingDraft().categoryId;
    const productId = service.backendProductId ?? service.id;
    const matches = (i: SelectedOrderItem) =>
      i.serviceId === service.id &&
      (!meta?.genderGroup || (i.genderGroup ?? 'shared') === meta.genderGroup) &&
      (!meta?.serviceOptionSlug || (i.serviceOptionSlug ?? '') === meta.serviceOptionSlug);

    this.updateCategoryItemsInDraft(categoryId, (items) => {
      const existing = items.find(matches);
      const nextVariations: Record<string, number> = {
        ...(existing?.variationQuantities ?? {}),
      };
      if (cleanQty <= 0) {
        delete nextVariations[optionId];
      } else {
        nextVariations[optionId] = cleanQty;
      }

      const totalQty = computeSelectedItemQuantity(
        {quantity: 0, variationQuantities: nextVariations},
        service.variationGroup,
      );

      if (totalQty <= 0) {
        return items.filter((i) => !matches(i));
      }

      const defaultOp =
        serviceOperation ??
        existing?.serviceOperation ??
        (service.supportedOperations?.length ? service.supportedOperations[0] : undefined);

      const updated: SelectedOrderItem = {
        serviceId: service.id,
        productId,
        categoryId,
        subcategoryId: service.backendSubcategoryId ?? service.subcategoryId,
        subcategoryName: service.subcategoryName,
        productName: service.name,
        unitLabel: service.unitLabel,
        estimatedUnitPrice: service.startingPrice,
        serviceOperation: defaultOp,
        quantity: totalQty,
        variationQuantities: nextVariations,
        notes: existing?.notes,
        genderGroup: meta?.genderGroup ?? existing?.genderGroup,
        serviceOptionSlug: meta?.serviceOptionSlug ?? existing?.serviceOptionSlug,
        serviceGroupLabel: meta?.serviceGroupLabel ?? existing?.serviceGroupLabel,
      };

      if (existing) {
        return items.map((i) => (matches(i) ? updated : i));
      }
      return [...items, updated];
    });
  }

  setDraftItemOperation(
    service: ServiceItem,
    serviceOperation: ServiceOperation,
    meta?: {genderGroup?: LaundryGenderGroup; serviceOptionSlug?: string},
  ): void {
    const categoryId = service.categoryId || this.bookingDraft().categoryId;
    const matches = (i: SelectedOrderItem) =>
      i.serviceId === service.id &&
      (!meta?.genderGroup || (i.genderGroup ?? 'shared') === meta.genderGroup) &&
      (!meta?.serviceOptionSlug || (i.serviceOptionSlug ?? '') === meta.serviceOptionSlug);
    this.updateCategoryItemsInDraft(categoryId, (items) =>
      items.map((i) => (matches(i) ? {...i, serviceOperation} : i)),
    );
  }

  removeDraftItem(
    categoryId: string,
    serviceId: string,
    meta?: {genderGroup?: LaundryGenderGroup; serviceOptionSlug?: string},
  ): void {
    const matches = (i: SelectedOrderItem) =>
      i.serviceId === serviceId &&
      (!meta?.genderGroup || (i.genderGroup ?? 'shared') === meta.genderGroup) &&
      (!meta?.serviceOptionSlug || (i.serviceOptionSlug ?? '') === meta.serviceOptionSlug);
    this.updateCategoryItemsInDraft(categoryId, (items) => items.filter((i) => !matches(i)));
  }

  clearDraftCategoryItems(categoryId: string): void {
    this.updateCategoryItemsInDraft(categoryId, () => []);
  }

  initBookingDraft(params?: {
    categoryId?: string;
    serviceId?: string;
    providerId?: string;
    recurring?: boolean;
    bookingMode?: BookingMode;
    additionalDetails?: string;
    reset?: boolean;
  }): void {
    const current = this.bookingDraft();
    const hasExplicitParams = Boolean(
      params?.categoryId ||
        params?.serviceId ||
        params?.providerId ||
        params?.recurring ||
        params?.bookingMode ||
        params?.additionalDetails ||
        params?.reset,
    );

    const existingTotalItems = Object.values(current.selectedItemsByCategory).reduce(
      (sum, list) => sum + list.reduce((s, item) => s + item.quantity, 0),
      0,
    );

    if (!hasExplicitParams && (existingTotalItems > 0 || current.additionalDetails.trim())) {
      return;
    }

    const provider = params?.providerId ? this.getProvider(params.providerId) : undefined;
    const defaultServiceId =
      params?.serviceId ??
      provider?.serviceIds[0] ??
      (params?.categoryId
        ? this.services().find((s) => s.categoryId === params.categoryId)?.id
        : undefined) ??
      this.services()[0]?.id ??
      '';
    const service = defaultServiceId
      ? this.getService(defaultServiceId) ?? this.services()[0]
      : undefined;
    const resolvedCategoryId =
      params?.categoryId ??
      service?.categoryId ??
      current.categoryId ??
      this.categories()[0]?.id ??
      '';

    const answers: Record<string, string | number | boolean | string[]> = params?.reset
      ? {}
      : {...current.answers};
    if (params?.recurring) {
      answers['frequency'] = 'Bi-weekly';
    }
    if (resolvedCategoryId && this.isLaundryCategory(resolvedCategoryId)) {
      answers['pickupDelivery'] = true;
    }

    const nextSelectedByCategory: Record<string, SelectedOrderItem[]> = params?.reset
      ? {}
      : {...current.selectedItemsByCategory};

    if (
      service &&
      params?.serviceId &&
      this.isCategoryItemized(resolvedCategoryId) &&
      !service.variationGroup &&
      (nextSelectedByCategory[resolvedCategoryId]?.length ?? 0) === 0
    ) {
      nextSelectedByCategory[resolvedCategoryId] = [
        {
          serviceId: service.id,
          productId: service.backendProductId ?? service.id,
          categoryId: resolvedCategoryId,
          subcategoryId: service.backendSubcategoryId ?? service.subcategoryId,
          subcategoryName: service.subcategoryName,
          productName: service.name,
          unitLabel: service.unitLabel,
          estimatedUnitPrice: service.startingPrice,
          serviceOperation: service.supportedOperations?.[0],
          quantity: 1,
          variationQuantities: {},
        },
      ];
    }

    this.bookingDraft.set({
      categoryId: resolvedCategoryId,
      serviceId: service?.id ?? '',
      bookingMode: params?.bookingMode ?? (params?.reset ? 'book' : current.bookingMode),
      preselectedProviderId: params?.providerId,
      selectedItemsByCategory: nextSelectedByCategory,
      answers,
      additionalDetails:
        params?.additionalDetails?.trim() ?? (params?.reset ? '' : current.additionalDetails),
      specialInstructions: params?.reset ? '' : current.specialInstructions,
      photos: params?.reset ? [] : current.photos,
      addressId: current.addressId || this.activeAddress()?.id || this.addresses()[0]?.id || '',
      deliveryRecipient: params?.reset ? undefined : current.deliveryRecipient,
      scheduledDate: current.scheduledDate || new Date().toISOString().slice(0, 10),
      scheduledSlot: current.scheduledSlot || '10:00 AM',
      flexibleSchedule: params?.reset ? false : current.flexibleSchedule,
      budgetAmount:
        service?.budgetGuidance?.min ?? service?.startingPrice ?? current.budgetAmount ?? 15000,
    });
    this.persist();
  }

  updateBookingDraft(patch: Partial<BookingDraft>): void {
    this.bookingDraft.update((current) => ({...current, ...patch}));
    this.persist();
  }

  private mapBackendBookingToModel(bk: CustomerBookingRow, fallbackAddr?: SavedAddress): Booking {
    const agreedKobo = typeof bk.agreed_price_kobo === 'number' ? bk.agreed_price_kobo : undefined;
    const platformKobo =
      typeof bk.platform_fee_kobo === 'number' ? bk.platform_fee_kobo : undefined;
    const deliveryKobo =
      typeof bk.delivery_fee_kobo === 'number' ? bk.delivery_fee_kobo : undefined;
    const totalReservedKobo =
      typeof bk.total_reserved_kobo === 'number' ? bk.total_reserved_kobo : undefined;
    const agreed = agreedKobo !== undefined ? Math.round(agreedKobo / 100) : 0;
    const platformFee = platformKobo !== undefined ? Math.round(platformKobo / 100) : 0;
    const deliveryTotal = deliveryKobo !== undefined ? Math.round(deliveryKobo / 100) : 0;
    const baseAddr: SavedAddress = fallbackAddr ??
      this.activeAddress() ?? {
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
    return {
      id: bk.id,
      backendBookingId: bk.id,
      backendOrderId: bk.order_id,
      reference: String(bk.booking_reference ?? bk.id),
      requestId: String(bk.order_id ?? ''),
      offerId: '',
      serviceId: String(bk.items?.[0]?.['product_id'] ?? ''),
      serviceName: String(bk.items?.[0]?.['product_name'] ?? 'Booking'),
      categoryId: '',
      bookingMode: 'book',
      providerId: String(bk.provider_id ?? ''),
      address: {
        ...baseAddr,
        formattedAddress: bk.formatted_address ?? baseAddr.formattedAddress,
        street: String(bk.formatted_address ?? baseAddr.street),
      },
      fulfilmentMode: requiresPickup ? 'pickup_delivery' : 'self_dropoff',
      scheduledDate: String(bk.scheduled_date ?? ''),
      scheduledSlot: String(bk.scheduled_time ?? ''),
      agreedPrice: agreed,
      agreedPriceKobo: agreedKobo,
      platformFeeKobo: platformKobo,
      deliveryFeeKobo: deliveryKobo,
      totalReservedKobo,
      pickupDeliveryIncluded: requiresPickup,
      pickupFee: deliveryTotal > 0 ? Math.round(deliveryTotal / 2) : 0,
      deliveryFee: deliveryTotal > 0 ? deliveryTotal - Math.round(deliveryTotal / 2) : 0,
      platformFee,
      noShowFee: 0,
      noShowFeeApplied: 0,
      paymentStatus: this.mapPaymentStatus(bk.payment_status),
      backendPaymentStatus: typeof bk.payment_status === 'string' ? bk.payment_status : undefined,
      backendStatus: statusStr || undefined,
      status: this.mapBookingStatus(statusStr),
      liveLocationEnabled: false,
      progressSteps: [
        {key: 'confirmed', label: 'Booking confirmed', completed: true, timestamp: 'Confirmed'},
        {
          key: 'preparing',
          label: 'Provider preparing',
          completed: Boolean(statusStr && statusStr !== 'pending'),
        },
        {
          key: 'on_the_way',
          label: 'Provider on the way',
          completed: statusStr === 'completed' || statusStr === 'delivered',
        },
        {
          key: 'arrived',
          label: 'Provider arrived',
          completed: statusStr === 'completed' || statusStr === 'delivered',
        },
        {
          key: 'in_progress',
          label: 'Service in progress',
          completed: statusStr === 'completed' || statusStr === 'delivered',
        },
        {
          key: 'completed',
          label: 'Service completed',
          completed: statusStr === 'completed',
        },
      ],
      backendItems: Array.isArray(bk.items) ? bk.items : undefined,
      backendHistory: Array.isArray(bk.history) ? bk.history : undefined,
      backendDispatches: Array.isArray(bk.dispatches) ? bk.dispatches : undefined,
      createdAt: bk.created_at ? bk.created_at.slice(0, 10) : '',
    };
  }

  private getOrCreateIdempotencyKey(scope: string): string {
    const storageKey = `blimi_idem_${scope}`;
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem(storageKey);
      if (existing) return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `idem-${crypto.randomUUID()}`
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(storageKey, generated);
    }
    return generated;
  }

  clearIdempotencyKey(scope: string): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(`blimi_idem_${scope}`);
    }
  }

  async syncWalletFromBackend(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.walletBusy.set(true);
    try {
      const [walletRes, txnsRes] = await Promise.allSettled([
        this.customerApi.getWallet(),
        this.customerApi.listWalletTransactions(),
      ]);
      if (walletRes.status === 'fulfilled') {
        const w = walletRes.value;
        this.walletAvailableBalance.set(Math.round(Number(w.available_balance_kobo ?? 0) / 100));
        this.walletReservedBalance.set(Math.round(Number(w.reserved_balance_kobo ?? 0) / 100));
      }
      if (txnsRes.status === 'fulfilled' && Array.isArray(txnsRes.value)) {
        const mapped: TransactionRecord[] = txnsRes.value.map((row) => {
          const amountKobo = Number(
            row['amount_kobo'] ?? row['gross_amount_kobo'] ?? row['net_amount_kobo'] ?? 0,
          );
          const rawStatus = String(row['status'] ?? 'pending').toLowerCase();
          const status: TransactionRecord['status'] =
            rawStatus.includes('success') || rawStatus === 'completed' || rawStatus === 'settled'
              ? 'successful'
              : rawStatus.includes('fail')
                ? 'failed'
                : rawStatus.includes('reserve')
                  ? 'reserved'
                  : rawStatus.includes('capture')
                    ? 'captured'
                    : rawStatus.includes('release') || rawStatus.includes('refund')
                      ? 'released'
                      : 'pending';
          return {
            id: row.id,
            reference: String(row['reference'] ?? row['transaction_reference'] ?? row.id),
            bookingId: String(row['booking_id'] ?? ''),
            bookingReference: String(row['booking_reference'] ?? row['type'] ?? 'WALLET'),
            description: String(row['description'] ?? row['narration'] ?? row['type'] ?? 'Wallet transaction'),
            amount: Math.round(amountKobo / 100),
            dateLabel: row.created_at ? row.created_at.slice(0, 10) : '',
            methodLabel: String(row['payment_method'] ?? 'blimi Wallet'),
            status,
          };
        });
        this.transactions.set(mapped);
      }
    } finally {
      this.walletBusy.set(false);
    }
  }

  async topUpWallet(
    amount: number,
  ): Promise<{
    ok: boolean;
    error?: string;
    checkoutUrl?: string | null;
    reference?: string | null;
  }> {
    const cleanAmount = Math.round(amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount < 500) {
      return {ok: false, error: 'Minimum top-up amount is ₦500.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to fund your wallet.'};
    }
    this.walletBusy.set(true);
    try {
      const amountKobo = cleanAmount * 100;
      const scope = `wallet-fund-${amountKobo}`;
      const idempotencyKey = this.getOrCreateIdempotencyKey(scope);
      const callbackUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/wallet`
          : undefined;
      const res = await this.customerApi.initializeWalletFunding({
        amountKobo,
        idempotencyKey,
        callbackUrl,
      });
      const rawUrl =
        res.authorization_url ??
        res.checkout_url ??
        res.payment_url ??
        res.authorizationUrl ??
        res.checkoutUrl ??
        res.paymentUrl;
      const checkoutUrl = sanitizeExternalHttpsUrl(rawUrl);
      const reference = String(res.reference ?? res.payment_reference ?? res.id ?? '');
      this.clearIdempotencyKey(scope);
      return {ok: true, checkoutUrl, reference: reference || null};
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to initialize wallet funding payment.'),
      };
    } finally {
      this.walletBusy.set(false);
    }
  }

  async initializeBookingPaymentWithKora(
    bookingId: string,
    callbackUrl?: string,
  ): Promise<{
    ok: boolean;
    error?: string;
    checkoutUrl?: string | null;
    reference?: string | null;
  }> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to complete payment.'};
    }
    const scope = `booking-pay-${bookingId}`;
    const idempotencyKey = this.getOrCreateIdempotencyKey(scope);
    try {
      const res = await this.customerApi.initializeBookingPayment(bookingId, {
        idempotencyKey,
        callbackUrl:
          callbackUrl ??
          (typeof window !== 'undefined'
            ? `${window.location.origin}/checkout/${encodeURIComponent(bookingId)}/result`
            : undefined),
      });
      const rawUrl =
        res.authorization_url ??
        res.checkout_url ??
        res.payment_url ??
        res.authorizationUrl ??
        res.checkoutUrl ??
        res.paymentUrl;
      const checkoutUrl = sanitizeExternalHttpsUrl(rawUrl);
      const reference = String(res.reference ?? res.payment_reference ?? res.id ?? '');
      return {ok: true, checkoutUrl, reference: reference || null};
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to initialize Kora Pay checkout.'),
      };
    }
  }

  async verifyPaymentReference(
    reference: string,
  ): Promise<{ok: boolean; data?: GETCustomerPaymentsVerifyReferenceResponse; error?: string}> {
    if (!reference.trim()) {
      return {ok: false, error: 'Payment reference is missing.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to verify payment status.'};
    }
    try {
      const data = await this.customerApi.verifyPayment(reference.trim());
      return {ok: true, data};
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to verify payment status with server.'),
      };
    }
  }

  async refreshBookingFromBackend(bookingId: string): Promise<Booking | undefined> {
    if (!bookingId || !this.customerApi.hasLiveSession()) return this.getBooking(bookingId);
    try {
      const bk = await this.customerApi.getBooking(bookingId);
      const mapped = this.mapBackendBookingToModel(bk);
      this.bookings.update((list) => {
        const idx = list.findIndex((item) => item.id === mapped.id || item.backendBookingId === mapped.id);
        if (idx === -1) return [mapped, ...list];
        const next = [...list];
        next[idx] = {...next[idx], ...mapped};
        return next;
      });
      this.persist();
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
      this.persist();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to cancel order.')};
    }
  }

  estimatedOrderAmounts(offerId: string): {
    agreedPrice: number;
    pickupDeliveryIncluded: boolean;
    pickupFee: number;
    deliveryFee: number;
    platformFee: number | null;
    logisticsQuoted: boolean;
    totalAmount: number | null;
    authoritativeTotalKobo?: number;
  } | null {
    const offer = this.getOffer(offerId);
    if (!offer) return null;
    const req = this.getRequest(offer.requestId);
    if (!req) return null;
    const isLaundry = this.isLaundryCategory(req.categoryId);
    const pickupDeliveryIncluded =
      req.fulfilmentMode === 'pickup_delivery' ||
      (req.fulfilmentMode !== 'self_dropoff' &&
        (req.answers['pickupDelivery'] === true ||
          (isLaundry && req.answers['pickupDelivery'] !== false)));
    const agreedPrice =
      typeof offer.subtotalKobo === 'number' && offer.subtotalKobo > 0
        ? Math.round(offer.subtotalKobo / 100)
        : offer.proposedPrice;
    const platformFee =
      typeof offer.platformFeeKobo === 'number' ? Math.round(offer.platformFeeKobo / 100) : null;
    // Logistics quote is fetched from POST /api/v1/customer/logistics/quotes after booking creation.
    const totalAmount =
      typeof offer.estimatedTotalKobo === 'number'
        ? Math.round(offer.estimatedTotalKobo / 100)
        : platformFee !== null
          ? agreedPrice + platformFee
          : null;
    return {
      agreedPrice,
      pickupDeliveryIncluded,
      pickupFee: 0,
      deliveryFee: 0,
      platformFee,
      logisticsQuoted: false,
      totalAmount,
      authoritativeTotalKobo: offer.estimatedTotalKobo,
    };
  }

  private to24HourTime(slot: string): string {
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

  async submitServiceRequestWithMatching(): Promise<ServiceRequest> {
    if (this.orderSubmitPromise) {
      return this.orderSubmitPromise;
    }

    this.orderSubmitPromise = this.executeSubmitServiceRequestWithMatching();
    try {
      return await this.orderSubmitPromise;
    } finally {
      this.orderSubmitPromise = null;
    }
  }

  private async executeSubmitServiceRequestWithMatching(): Promise<ServiceRequest> {
    const draft = this.bookingDraft();
    const categoryId =
      draft.categoryId ||
      this.getService(draft.serviceId)?.categoryId ||
      this.categories()[0]?.id ||
      '';
    const category = this.getCategory(categoryId);
    const categoryServices = this.services().filter((s) => s.categoryId === categoryId);
    const categorySubcategories = this.getSubcategoriesForCategory(categoryId);
    const isItemized = isItemizedServiceCategory(category, categoryServices, categorySubcategories);

    const draftSelectedItems = draft.selectedItemsByCategory[categoryId] ?? [];
    const summary = computeCategorySelectionSummary(draftSelectedItems, this.servicesById());
    const payloadItems = buildOrderPayloadItems(draftSelectedItems, this.servicesById());

    const fallbackService =
      (draft.serviceId ? this.getService(draft.serviceId) : undefined) ??
      categoryServices[0] ??
      this.services()[0];
    const firstSelectedService = summary.lines[0]
      ? this.getService(summary.lines[0].item.serviceId)
      : undefined;
    const primaryService = firstSelectedService ?? fallbackService;

    const address =
      this.addresses().find((a) => a.id === draft.addressId) ?? this.activeAddress();

    if (!address) {
      throw new Error('Please add or select a service location before finding providers.');
    }

    if (!this.customerApi.hasLiveSession()) {
      throw new Error('Please sign in to submit a service request.');
    }

    const resolvedCategoryId =
      primaryService?.backendCategoryId ??
      category?.id ??
      categoryId;

    if (!resolvedCategoryId) {
      throw new Error('Please select a service category first.');
    }

    if (isItemized && payloadItems.length === 0) {
      throw new Error('Please select at least one item and quantity before finding providers.');
    }

    const singleProductId = primaryService?.backendProductId ?? primaryService?.id ?? '';
    const finalItems =
      payloadItems.length > 0
        ? payloadItems
        : singleProductId
          ? [
              {
                productId: singleProductId,
                quantity: 1,
                notes: draft.additionalDetails || undefined,
              },
            ]
          : [];

    if (finalItems.length === 0) {
      throw new Error('Please select an available item or service from the catalog first.');
    }

    const serviceName =
      summary.lines.length > 0
        ? summary.lines.length === 1
          ? `${summary.lines[0].quantity} × ${summary.lines[0].item.productName}`
          : `${category?.name ?? 'Laundry'} (${summary.totalItemCount} items)`
        : primaryService?.name ?? category?.name ?? 'Service Request';

    const estimatedSubtotal = summary.estimatedSubtotal ?? undefined;
    const budget = isItemized
      ? estimatedSubtotal ?? draft.budgetAmount ?? 0
      : draft.budgetAmount ?? primaryService?.startingPrice ?? 15000;
    const bookingMode = draft.bookingMode ?? 'book';
    const isInstant = bookingMode === 'instant';

    const newRequest: ServiceRequest = {
      id: `req-${Date.now()}`,
      reference: `REQ-${Math.floor(1000 + Math.random() * 8999)}`,
      categoryId: resolvedCategoryId,
      serviceId: finalItems[0].productId,
      serviceName,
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
      selectedItems: summary.lines.map((l) => l.item),
      totalItemCount: summary.totalItemCount > 0 ? summary.totalItemCount : undefined,
      estimatedSubtotal,
      createdAt: 'Just now',
      status: 'open',
    };

    let matchedSpecs: {
      providerId: string;
      quotedPrice: number;
      distanceKm: number;
      availability: string;
      subtotalKobo?: number;
      platformFeeKobo?: number;
      estimatedTotalKobo?: number;
      lineItems?: CustomerOrderMatch['lineItems'];
      verificationStatus?: string;
      isAvailable?: boolean;
      matchScore?: number;
      ratingAvg?: number;
      reviewCount?: number;
      completedJobsCount?: number;
      providerType?: string;
    }[] = [];

    const coords = this.areaCoords(address.area);
    const preferredDate =
      draft.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.scheduledDate)
        ? draft.scheduledDate
        : new Date().toISOString().slice(0, 10);
    const preferredTime = this.to24HourTime(draft.scheduledSlot || '10:00');
    const requiresPickup =
      draft.fulfilmentMode === 'pickup_delivery' ||
      (draft.fulfilmentMode !== 'self_dropoff' &&
        (draft.answers['pickupDelivery'] === true || this.isLaundryCategory(resolvedCategoryId)));

    const resolvedSubcategoryId =
      resolveSingleOrderSubcategoryId(draftSelectedItems, this.servicesById()) ??
      (isItemized ? undefined : primaryService?.backendSubcategoryId);

    const deliveryAddr = draft.deliveryAddressId
      ? this.addresses().find((a) => a.id === draft.deliveryAddressId)
      : undefined;
    const combinedDeliveryInstructions = [
      address.instructions || draft.specialInstructions || '',
      deliveryAddr && deliveryAddr.id !== address.id
        ? `Return delivery address: ${deliveryAddr.formattedAddress ?? `${deliveryAddr.street}, ${deliveryAddr.area}, ${deliveryAddr.city}`}`
        : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const orderPayload: CreateOrderDto = {
      categoryId: resolvedCategoryId,
      subcategoryId: resolvedSubcategoryId,
      items: finalItems,
      addressId: address.backendAddressId,
      formattedAddress:
        address.formattedAddress ?? `${address.street}, ${address.area}, ${address.city}`,
      latitude: address.latitude ?? coords.latitude,
      longitude: address.longitude ?? coords.longitude,
      locationVerificationStatus: address.latitude ? 'geocoded' : 'unverified',
      landmark: address.landmark,
      deliveryInstructions: combinedDeliveryInstructions || undefined,
      preferredDate,
      preferredTime,
      requiresPickup,
      requiresReturnDelivery: requiresPickup,
      additionalInstructions: draft.additionalDetails || undefined,
    };

    const createdOrder = await this.customerApi.createOrder(orderPayload);
    newRequest.id = createdOrder.id;
    newRequest.backendOrderId = createdOrder.id;
    newRequest.backendStatus = typeof createdOrder.status === 'string' ? createdOrder.status : undefined;
    newRequest.reference = String(createdOrder.order_reference ?? createdOrder.id);
    newRequest.fulfilmentMode = requiresPickup ? 'pickup_delivery' : 'self_dropoff';
    newRequest.deliveryAddress = deliveryAddr;

    try {
      const matchQuery =
        !isItemized && budget > 0
          ? {maxPriceKobo: Math.round(budget * 100 * 1.4)}
          : undefined;
      const liveMatches: CustomerOrderMatch[] = await this.customerApi.getOrderMatches(
        createdOrder.id,
        matchQuery,
      );

      if (liveMatches.length > 0) {
        this.providers.update((existing) => {
          const next = [...existing];
          for (const m of liveMatches) {
            if (!next.some((p) => p.id === m.providerId)) {
              const initials = m.publicBrandName
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() ?? '')
                .join('');
              next.push({
                id: m.providerId,
                name: m.publicBrandName,
                initials: initials || 'VP',
                brandTint: '#FEF6D8',
                phone: '',
                dispatchContactName: '',
                facilityAddress: {street: '', area: '', city: ''},
                verified: m.verificationStatus === 'verified',
                rating: m.ratingAvg || 0,
                reviewCount: m.reviewCount || 0,
                mainCategoryId: resolvedCategoryId,
                mainCategoryName: category?.name ?? 'Service',
                serviceIds: finalItems.map((i) => i.productId),
                operatingAreas: [address.area].filter(Boolean),
                distanceByArea: {[address.area]: Number(m.distanceKm.toFixed(1))},
                about: `${m.completedJobsCount} completed bookings on blimi.`,
                availability: m.isAvailable ? 'Available today' : 'Scheduled slots',
                coverImage: primaryService?.image ?? IMG_CLEANING,
                portfolioImages: [],
                reviews: [],
              });
            }
          }
          return next;
        });

        matchedSpecs = liveMatches.map((m) => ({
          providerId: m.providerId,
          quotedPrice: Math.round((m.subtotalKobo || m.estimatedTotalKobo) / 100),
          distanceKm: Number(m.distanceKm.toFixed(1)),
          availability: m.isAvailable ? 'Available today' : 'Scheduled slots',
          subtotalKobo: m.subtotalKobo,
          platformFeeKobo: m.platformFeeKobo,
          estimatedTotalKobo: m.estimatedTotalKobo,
          lineItems: m.lineItems,
          verificationStatus: m.verificationStatus,
          isAvailable: m.isAvailable,
          matchScore: m.matchScore,
          ratingAvg: m.ratingAvg,
          reviewCount: m.reviewCount,
          completedJobsCount: m.completedJobsCount,
          providerType: m.providerType,
        }));
      }
    } catch {
      matchedSpecs = [];
    }

    this.requests.update((list) => [newRequest, ...list]);

    const finalReqId = newRequest.id;
    const newOffers: ServiceOffer[] = matchedSpecs
      .map((spec, index) => {
        const prov = this.getProvider(spec.providerId);
        if (!prov) return null;
        const msg = isInstant
          ? `Ready for priority ${serviceName} (${spec.distanceKm} km away).`
          : `${spec.availability} · ${spec.distanceKm} km away.`;

        return {
          id: `off-${Date.now()}-${index}`,
          requestId: finalReqId,
          providerId: prov.id,
          proposedPrice: spec.quotedPrice,
          distanceKm: spec.distanceKm,
          subtotalKobo: spec.subtotalKobo,
          platformFeeKobo: spec.platformFeeKobo,
          estimatedTotalKobo: spec.estimatedTotalKobo,
          lineItems: spec.lineItems,
          verificationStatus: spec.verificationStatus,
          isAvailable: spec.isAvailable,
          matchScore: spec.matchScore,
          ratingAvg: spec.ratingAvg,
          reviewCount: spec.reviewCount,
          completedJobsCount: spec.completedJobsCount,
          providerType: spec.providerType,
          availabilityLabel: isInstant
            ? `${draft.scheduledDate} · Priority dispatch`
            : `${draft.scheduledDate} · ${draft.scheduledSlot}`,
          message: msg,
          createdAt: 'Just now',
          status: 'pending',
          history: [],
        } as ServiceOffer;
      })
      .filter((o): o is ServiceOffer => o !== null);

    if (newOffers.length > 0) {
      this.offers.update((list) => [...newOffers, ...list]);
      this.notifications.update((list) => [
        {
          id: `act-${Date.now()}`,
          category: 'offers',
          title: `${newOffers.length} nearby ${newOffers.length === 1 ? 'provider' : 'providers'} matched.`,
          description: `Compare options for your ${serviceName} request (${newRequest.reference}).`,
          timestamp: 'Just now',
          read: false,
          route: `/requests/${finalReqId}/offers`,
        },
        ...list,
      ]);
    }

    this.clearDraftCategoryItems(categoryId);
    this.persist();
    return newRequest;
  }

  async refreshOrderMatchesWithCustomerApi(
    requestId: string,
  ): Promise<{ok: boolean; error?: string}> {
    const req = this.getRequest(requestId);
    if (!req?.backendOrderId || !this.customerApi.hasLiveSession()) {
      return {ok: true};
    }
    try {
      const liveMatches = await this.customerApi.refreshOrderMatches(req.backendOrderId);
      if (liveMatches.length > 0) {
        this.providers.update((existing) => {
          const next = [...existing];
          for (const m of liveMatches) {
            if (!next.some((p) => p.id === m.providerId)) {
              const initials = m.publicBrandName
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() ?? '')
                .join('');
              next.push({
                id: m.providerId,
                name: m.publicBrandName,
                initials: initials || 'VP',
                brandTint: '#FEF6D8',
                phone: '',
                dispatchContactName: `${m.publicBrandName} Dispatch`,
                facilityAddress: {street: req.address.area, area: req.address.area, city: req.address.city},
                verified: m.verificationStatus === 'verified',
                rating: m.ratingAvg || 0,
                reviewCount: m.reviewCount || 0,
                mainCategoryId: req.categoryId,
                mainCategoryName: this.getCategory(req.categoryId)?.name ?? 'Service',
                serviceIds: req.serviceId ? [req.serviceId] : [],
                operatingAreas: [req.address.area],
                distanceByArea: {[req.address.area]: Number(m.distanceKm.toFixed(1))},
                about: `${m.completedJobsCount} completed bookings on blimi.`,
                availability: m.isAvailable ? 'Available today' : 'Scheduled slots',
                coverImage: IMG_CLEANING,
                portfolioImages: [],
                reviews: [],
              });
            }
          }
          return next;
        });

        const refreshedOffers: ServiceOffer[] = liveMatches.map((m, idx) => ({
          id: `off-ref-${Date.now()}-${idx}`,
          requestId: req.id,
          providerId: m.providerId,
          proposedPrice: Math.round((m.subtotalKobo || m.estimatedTotalKobo) / 100),
          distanceKm: Number(m.distanceKm.toFixed(1)),
          subtotalKobo: m.subtotalKobo,
          platformFeeKobo: m.platformFeeKobo,
          estimatedTotalKobo: m.estimatedTotalKobo,
          lineItems: m.lineItems,
          verificationStatus: m.verificationStatus,
          isAvailable: m.isAvailable,
          matchScore: m.matchScore,
          ratingAvg: m.ratingAvg,
          reviewCount: m.reviewCount,
          completedJobsCount: m.completedJobsCount,
          providerType: m.providerType,
          availabilityLabel: `${req.scheduledDate} · ${req.scheduledSlot}`,
          message: `${m.isAvailable ? 'Available today' : 'Scheduled slots'} · ${m.distanceKm.toFixed(1)} km away.`,
          createdAt: 'Just now',
          status: 'pending',
          history: [],
        }));
        this.offers.update((list) => [
          ...refreshedOffers,
          ...list.filter((o) => o.requestId !== req.id),
        ]);
        this.persist();
      }
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  submitCounteroffer(offerId: string, proposedAmount: number, message: string): void {
    const offer = this.getOffer(offerId);
    if (!offer) return;
    const provider = this.getProvider(offer.providerId);
    const customerMsg = message.trim() || `Can we agree on ${this.formatNgn(proposedAmount)}?`;

    const minAcceptable = Math.round(offer.proposedPrice * 0.85);
    const providerAccepted = proposedAmount >= minAcceptable;
    const counterPrice = providerAccepted
      ? proposedAmount
      : Math.round((offer.proposedPrice + proposedAmount) / 2 / 500) * 500;

    const providerReplyText = providerAccepted
      ? `Agreed at ${this.formatNgn(proposedAmount)}. Ready when you confirm.`
      : `We can meet halfway at ${this.formatNgn(counterPrice)}.`;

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

  async confirmOrderFromOffer(
    offerId: string,
    deliveryRecipient?: DeliveryRecipient,
    paymentMethod: 'wallet' | 'kora' = 'kora',
  ): Promise<{
    ok: boolean;
    insufficientFunds?: boolean;
    shortfall?: number;
    error?: string;
    booking?: Booking;
    paymentUrl?: string | null;
    paymentReference?: string | null;
  }> {
    const offer = this.getOffer(offerId);
    if (!offer) return {ok: false, error: 'Offer not found.'};
    const req = this.getRequest(offer.requestId);
    if (!req) return {ok: false, error: 'Request not found.'};
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to confirm and book this order.'};
    }
    if (!req.backendOrderId) {
      return {ok: false, error: 'This request is missing a backend order reference. Please submit it again.'};
    }

    const amounts = this.estimatedOrderAmounts(offerId);
    if (paymentMethod === 'wallet' && amounts?.totalAmount !== null && amounts?.totalAmount !== undefined) {
      const available = this.walletAvailableBalance();
      if (available < amounts.totalAmount) {
        return {
          ok: false,
          insufficientFunds: true,
          shortfall: amounts.totalAmount - available,
          error: 'Insufficient wallet balance. Fund your wallet or pay with Kora Pay.',
        };
      }
    }

    const scope = `book-${req.backendOrderId}-${offer.providerId}-${paymentMethod}`;
    const idempotencyKey = this.getOrCreateIdempotencyKey(scope);
    this.walletBusy.set(true);
    try {
      const callbackUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/bookings`
          : undefined;
      const bookRes = await this.customerApi.bookOrder(req.backendOrderId, {
        providerId: offer.providerId,
        paymentMethod,
        idempotencyKey,
        callbackUrl,
      });

      const backendBookingRow = bookRes.booking as CustomerBookingRow;
      const booking = this.finalizeBookingRecord(offerId, {
        bookingId: backendBookingRow?.id,
        bookingRef:
          typeof backendBookingRow?.['booking_reference'] === 'string'
            ? backendBookingRow['booking_reference']
            : undefined,
        paymentStatus:
          paymentMethod === 'wallet'
            ? this.mapPaymentStatus(String(backendBookingRow?.['payment_status'] ?? 'reserved'))
            : this.mapPaymentStatus(String(backendBookingRow?.['payment_status'] ?? 'pending')),
        backendBookingRow,
        deliveryRecipient: deliveryRecipient ?? req.deliveryRecipient,
      });

      const rawPay = bookRes.payment as Record<string, unknown> | null;
      const rawUrl =
        rawPay?.['authorization_url'] ??
        rawPay?.['checkout_url'] ??
        rawPay?.['payment_url'] ??
        rawPay?.['authorizationUrl'] ??
        rawPay?.['checkoutUrl'] ??
        rawPay?.['paymentUrl'];
      const paymentUrl = sanitizeExternalHttpsUrl(rawUrl);
      const paymentReference = rawPay
        ? String(rawPay['reference'] ?? rawPay['payment_reference'] ?? rawPay['id'] ?? '')
        : '';

      this.clearIdempotencyKey(scope);
      // Re-sync authoritative wallet state from backend instead of optimistic local deduction.
      void this.syncWalletFromBackend();

      if (!booking) {
        return {ok: false, error: 'Booking was created on server but could not be mapped locally.'};
      }
      return {
        ok: true,
        booking,
        paymentUrl,
        paymentReference: paymentReference || null,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to confirm order with server. Please try again.'),
      };
    } finally {
      this.walletBusy.set(false);
    }
  }

  acceptOffer(offerId: string): Booking | undefined {
    return this.finalizeBookingRecord(offerId, {paymentStatus: 'pending'});
  }

  private finalizeBookingRecord(
    offerId: string,
    opts?: {
      bookingId?: string;
      bookingRef?: string;
      paymentStatus?: Booking['paymentStatus'];
      walletReservationId?: string;
      reservedAmount?: number;
      deliveryRecipient?: DeliveryRecipient;
      backendBookingRow?: CustomerBookingRow;
    },
  ): Booking | undefined {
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
                message: 'Order confirmed.',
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

    const bk = opts?.backendBookingRow;
    const agreedKobo =
      typeof bk?.agreed_price_kobo === 'number' ? bk.agreed_price_kobo : offer.subtotalKobo;
    const platformKobo =
      typeof bk?.platform_fee_kobo === 'number' ? bk.platform_fee_kobo : offer.platformFeeKobo;
    const deliveryKobo =
      typeof bk?.delivery_fee_kobo === 'number' ? bk.delivery_fee_kobo : undefined;
    const totalReservedKobo =
      typeof bk?.total_reserved_kobo === 'number' ? bk.total_reserved_kobo : offer.estimatedTotalKobo;

    const agreedPrice = agreedKobo !== undefined ? Math.round(agreedKobo / 100) : offer.proposedPrice;
    const platformFee = platformKobo !== undefined ? Math.round(platformKobo / 100) : 0;
    const deliveryTotal = deliveryKobo !== undefined ? Math.round(deliveryKobo / 100) : 0;
    const isLaundry = this.isLaundryCategory(req.categoryId);
    const pickupDeliveryIncluded =
      req.fulfilmentMode === 'pickup_delivery' ||
      (req.fulfilmentMode !== 'self_dropoff' &&
        (req.answers['pickupDelivery'] === true ||
          (isLaundry && req.answers['pickupDelivery'] !== false)));

    const newBooking: Booking = {
      id: opts?.bookingId ?? `bk-${Date.now()}`,
      backendBookingId: opts?.bookingId,
      backendOrderId: req.backendOrderId,
      reference: opts?.bookingRef ?? req.reference,
      requestId: req.id,
      offerId: offer.id,
      serviceId: req.serviceId,
      serviceName: req.serviceName,
      categoryId: req.categoryId,
      bookingMode: req.bookingMode ?? 'book',
      providerId: offer.providerId,
      address: req.address,
      deliveryAddress: req.deliveryAddress,
      deliveryRecipient: opts?.deliveryRecipient ?? req.deliveryRecipient,
      fulfilmentMode: req.fulfilmentMode ?? (pickupDeliveryIncluded ? 'pickup_delivery' : 'self_dropoff'),
      scheduledDate: req.scheduledDate,
      scheduledSlot: req.scheduledSlot,
      agreedPrice,
      agreedPriceKobo: agreedKobo,
      platformFeeKobo: platformKobo,
      deliveryFeeKobo: deliveryKobo,
      totalReservedKobo,
      pickupDeliveryIncluded,
      pickupFee: deliveryTotal > 0 ? Math.round(deliveryTotal / 2) : 0,
      deliveryFee: deliveryTotal > 0 ? deliveryTotal - Math.round(deliveryTotal / 2) : 0,
      platformFee,
      noShowFee: 0,
      noShowFeeApplied: 0,
      paymentStatus: opts?.paymentStatus ?? 'pending',
      backendPaymentStatus: typeof bk?.payment_status === 'string' ? bk.payment_status : undefined,
      backendStatus: typeof bk?.status === 'string' ? bk.status : undefined,
      walletReservationId: opts?.walletReservationId,
      reservedAmount: opts?.reservedAmount,
      status: this.mapBookingStatus(typeof bk?.status === 'string' ? bk.status : 'upcoming'),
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
        title: 'Your order is confirmed.',
        description: `${provider?.name ?? 'Provider'} is confirmed for ${req.serviceName}.`,
        timestamp: 'Just now',
        read: false,
        route: newBooking.pickupDeliveryIncluded
          ? `/bookings/${newBooking.id}/track`
          : `/bookings/${newBooking.id}`,
      },
      ...list,
    ]);
    this.persist();
    return newBooking;
  }

  async captureOrderPayment(
    bookingId: string,
    confirmedByRole: 'customer' | 'designated_recipient' | 'provider' | 'support' = 'customer',
  ): Promise<void> {
    const booking = this.getBooking(bookingId);
    if (!booking || booking.paymentStatus === 'paid') {
      return;
    }

    const riderFee = (booking.pickupFee ?? 0) + (booking.deliveryFee ?? 0);
    const totalAmount = booking.reservedAmount ?? this.getBookingTotal(booking);
    const commission = Math.round(booking.agreedPrice * 0.1);
    const providerSettlement = Math.max(0, booking.agreedPrice - commission);
    const ts = 'Just now';
    const settleRef = `SET-${Math.floor(10000 + Math.random() * 89999)}-VK`;

    this.walletReservedBalance.update((v) => Math.max(0, v - totalAmount));
    this.walletReservations.update((list) =>
      list.map((r) => (r.bookingId === bookingId ? {...r, status: 'captured', updatedAt: ts} : r)),
    );

    const settlement: SettlementRecord = {
      id: `settle-${Date.now()}`,
      bookingId,
      bookingReference: booking.reference,
      grossAmount: totalAmount,
      platformCommission: commission,
      providerSettlement,
      riderLogisticsSettlement: riderFee,
      status: 'settled',
      transactionRef: settleRef,
      settledAt: ts,
    };
    this.walletSettlements.update((list) => {
      const exists = list.some((s) => s.bookingId === bookingId);
      return exists ? list.map((s) => (s.bookingId === bookingId ? settlement : s)) : [settlement, ...list];
    });
    this.transactions.update((list) => [
      {
        id: `txn-cap-${Date.now()}`,
        reference: settleRef,
        bookingId,
        bookingReference: booking.reference,
        description: `Settled payment for ${booking.serviceName} (${confirmedByRole.replaceAll('_', ' ')})`,
        amount: totalAmount,
        dateLabel: ts,
        methodLabel: 'blimi Wallet (Captured)',
        type: 'order_capture',
        status: 'successful',
      },
      ...list,
    ]);
    this.bookings.update((list) =>
      list.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              paymentStatus: 'paid',
              providerSettledAmount: providerSettlement,
              riderSettledAmount: riderFee,
              commissionAmount: commission,
            }
          : b,
      ),
    );
    this.persist();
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
    void this.captureOrderPayment(bookingId, 'customer');
    this.persist();
  }

  cancelBooking(bookingId: string): void {
    const existing = this.getBooking(bookingId);
    if (existing?.paymentStatus === 'reserved') {
      const amt = existing.reservedAmount ?? this.getBookingTotal(existing);
      this.walletReservedBalance.update((v) => Math.max(0, v - amt));
      this.walletAvailableBalance.update((v) => v + amt);
      this.walletReservations.update((list) =>
        list.map((r) =>
          r.bookingId === bookingId ? {...r, status: 'released', updatedAt: 'Just now'} : r,
        ),
      );
      this.transactions.update((list) => [
        {
          id: `txn-rel-${Date.now()}`,
          reference: `REL-${Math.floor(10000 + Math.random() * 89999)}-VK`,
          bookingId,
          bookingReference: existing.reference,
          description: `Reservation released on cancellation (${existing.reference})`,
          amount: amt,
          dateLabel: 'Just now',
          methodLabel: 'blimi Wallet (Released)',
          type: 'reservation_release',
          status: 'released',
        },
        ...list,
      ]);
    }

    if (existing?.backendBookingId && this.customerApi.hasLiveSession()) {
      void this.customerApi
        .cancelBooking(existing.backendBookingId, {
          reason: 'Customer cancelled via blimi Customer app',
        })
        .catch(() => undefined);
    }

    this.bookings.update((list) =>
      list.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'cancelled',
              paymentStatus:
                b.paymentStatus === 'paid' || b.paymentStatus === 'reserved'
                  ? 'refunded'
                  : b.paymentStatus,
            }
          : b,
      ),
    );
    this.persist();
  }

  async cancelBookingWithCustomerApi(
    bookingId: string,
    reason: string,
  ): Promise<{ok: boolean; error?: string}> {
    const existing = this.getBooking(bookingId);
    if (existing?.backendBookingId && this.customerApi.hasLiveSession()) {
      try {
        await this.customerApi.cancelBooking(existing.backendBookingId, {reason});
      } catch (err: unknown) {
        return {ok: false, error: formatApiErrorMessage(err, 'Unable to cancel booking.')};
      }
    }
    this.cancelBooking(bookingId);
    return {ok: true};
  }

  async openDisputeWithCustomerApi(
    bookingId: string,
    reason: string,
    description: string,
  ): Promise<{ok: boolean; error?: string}> {
    const existing = this.getBooking(bookingId);
    if (existing?.backendBookingId && this.customerApi.hasLiveSession()) {
      try {
        await this.customerApi.openBookingDispute(existing.backendBookingId, {
          reason,
          description,
        });
      } catch (err: unknown) {
        return {ok: false, error: formatApiErrorMessage(err, 'Unable to open dispute.')};
      }
    }
    this.submitSupportTicket(`Dispute: ${reason}`, description, existing?.reference);
    return {ok: true};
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
      bookingReference: booking?.reference ?? 'BK',
      description: `${booking?.serviceName ?? 'Service'} · ${provider?.name ?? 'Provider'}`,
      amount: total,
      dateLabel: new Date().toLocaleDateString('en-NG', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      methodLabel: method ? `${method.brand} •••• ${method.last4}` : 'blimi Wallet',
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

  async submitReviewWithCustomerApi(
    bookingId: string,
    rating: number,
    comment: string,
    photoUrl?: string,
  ): Promise<{ok: boolean; error?: string}> {
    const booking = this.getBooking(bookingId);
    if (booking?.backendBookingId && this.customerApi.hasLiveSession()) {
      try {
        await this.customerApi.createReview({
          bookingId: booking.backendBookingId,
          rating,
          comment: comment.trim(),
        });
      } catch (err: unknown) {
        return {ok: false, error: formatApiErrorMessage(err, 'Unable to submit review.')};
      }
    }
    this.submitReview(bookingId, rating, comment, photoUrl);
    return {ok: true};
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
    if (this.customerApi.hasLiveSession() && !id.startsWith('act-')) {
      void this.customerApi.markNotificationRead(id).catch(() => undefined);
    }
    this.notifications.update((list) =>
      list.map((n) => (n.id === id ? {...n, read: true} : n)),
    );
    this.persist();
  }

  markAllNotificationsRead(): void {
    if (this.customerApi.hasLiveSession()) {
      for (const n of this.notifications()) {
        if (!n.read && !n.id.startsWith('act-')) {
          void this.customerApi.markNotificationRead(n.id).catch(() => undefined);
        }
      }
    }
    this.notifications.update((list) => list.map((n) => ({...n, read: true})));
    this.persist();
  }

  updateProfile(patch: Partial<CustomerProfile>): void {
    this.profile.update((p) => {
      const next = {...p, ...patch};
      const firstName = next.firstName?.trim() || '';
      const lastName = next.lastName?.trim() || '';
      const displayName = next.displayName?.trim() || '';
      const fullName =
        next.fullName?.trim() ||
        [firstName, lastName].filter(Boolean).join(' ') ||
        displayName ||
        '';
      next.fullName = fullName;
      const parts = fullName.trim().split(/\s+/).filter(Boolean);
      next.initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : fullName.slice(0, 2).toUpperCase() || next.initials || 'VK';
      return next;
    });
    this.persist();
  }

  async updateProfileWithCustomerApi(
    patch: Partial<CustomerProfile>,
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Your session is unavailable. Please sign in again.'};
    }
    const current = this.profile();
    const firstName = (patch.firstName ?? current.firstName ?? '').trim();
    const lastName = (patch.lastName ?? current.lastName ?? '').trim();
    const displayName = (patch.displayName ?? current.displayName ?? '').trim();
    const fullName = (
      patch.fullName ??
      current.fullName ??
      ([firstName, lastName].filter(Boolean).join(' ') || displayName)
    ).trim();
    const phone = (patch.phone ?? current.phone ?? '').trim();
    const email = (patch.email ?? current.email ?? '').trim();
    const safePhotoUrl =
      patch.photoUrl && patch.photoUrl.startsWith('https://') ? patch.photoUrl : undefined;

    const dto: UpdateCustomerProfileDto = {
      first_name: firstName || undefined,
      last_name: lastName || undefined,
      display_name: displayName || fullName || undefined,
      phone: phone || undefined,
      email: email || undefined,
      profile_url: safePhotoUrl,
    };
    try {
      await this.customerApi.updateProfile(dto);
      this.updateProfile({
        ...patch,
        firstName,
        lastName,
        displayName,
        fullName,
        phone,
        email,
        photoUrl: safePhotoUrl ?? patch.photoUrl ?? current.photoUrl,
      });
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to update profile.')};
    }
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
