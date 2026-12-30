import {computed, effect, inject, Injectable, signal} from '@angular/core';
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
  CustomerPaymentRow,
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
  extractApiError,
  formatApiErrorMessage,
  sanitizeExternalHttpsUrl,
} from './customer-api.service';
import {
  ActivityNotification,
  Booking,
  BookingChatMessage,
  BookingDraft,
  BookingMode,
  CustomerDisputeRecord,
  CustomerProfile,
  DeliveryRecipient,
  JobProgressStep,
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
import {PushNotificationsService} from './push-notifications.service';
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
const PENDING_PAYMENT_REFS_KEY = 'blimi_pending_payments_v1';
const PENDING_WALLET_TOPUP_KEY = 'blimi_pending_wallet_topup_v1';
const CATALOGUE_CACHE_TTL_MS = 5 * 60 * 1000;

export interface PendingPaymentTracker {
  reference: string;
  bookingId: string;
  status: 'initiated' | 'pending' | 'successful' | 'failed' | 'cancelled' | 'refunded';
  updatedAt: string;
}

function readPendingPaymentsMap(): Record<string, PendingPaymentTracker> {
  if (typeof sessionStorage === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(PENDING_PAYMENT_REFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PendingPaymentTracker>) : {};
  } catch {
    return {};
  }
}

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
  readonly pushNotifications = inject(PushNotificationsService);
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
  readonly disputes = signal<CustomerDisputeRecord[]>([]);
  readonly recentSearches = signal<string[]>([]);
  readonly popularSearches = signal<string[]>([]);
  readonly myReviews = signal<ProviderReview[]>([]);
  readonly chatMessages = signal<Record<string, BookingChatMessage[]>>({});

  // Wallet-First Accounting State (hydrated exclusively from backend APIs)
  readonly walletAvailableBalance = signal<number>(0);
  readonly walletReservedBalance = signal<number>(0);
  readonly walletCurrency = signal<string>('NGN');
  readonly walletStatus = signal<'idle' | 'loading' | 'ready' | 'disabled' | 'error'>('idle');
  readonly walletError = signal<string | null>(null);
  readonly walletReservations = signal<WalletReservation[]>([]);
  readonly walletSettlements = signal<SettlementRecord[]>([]);
  readonly walletBusy = signal<boolean>(false);

  // Backend payment history & active verification trackers
  readonly paymentRecords = signal<TransactionRecord[]>([]);
  readonly paymentsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly paymentsError = signal<string | null>(null);
  readonly pendingPaymentsByBooking = signal<Record<string, PendingPaymentTracker>>(
    readPendingPaymentsMap(),
  );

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
  private addressSeq = 0;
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

    effect(() => {
      const status = this.customerApi.sessionStatus();
      if (status === 'authenticated') {
        this.isAuthenticated.set(true);
      } else if (status === 'unauthenticated') {
        this.isAuthenticated.set(false);
      }
    });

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
      // Session restoration is owned asynchronously by Supabase Auth in the constructor;
      // do not fire protected requests before initializeSession() resolves.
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

  /** Authoritative checkout total comes strictly from backend `total_reserved_kobo`; never compute locally. */
  getBackendCheckoutTotal(booking: Booking): number | null {
    if (typeof booking.totalReservedKobo === 'number' && booking.totalReservedKobo > 0) {
      return Math.round(booking.totalReservedKobo / 100);
    }
    return null;
  }

  getBookingTotal(booking: Booking): number {
    const serverTotal = this.getBackendCheckoutTotal(booking);
    if (serverTotal !== null) return serverTotal;
    // Only reflect server-snapshotted subcomponents if total_reserved_kobo wasn't returned.
    if (booking.agreedPrice > 0) {
      return (
        booking.agreedPrice +
        (booking.deliveryFeeKobo ? Math.round(booking.deliveryFeeKobo / 100) : (booking.pickupFee ?? 0) + (booking.deliveryFee ?? 0)) +
        (booking.platformFeeKobo ? Math.round(booking.platformFeeKobo / 100) : (booking.platformFee ?? 0)) +
        (booking.noShowFeeApplied ?? 0)
      );
    }
    return 0;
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

  pushLogisticsNotification(_title: string, _description: string, _route: string): void {
    void _title;
    void _description;
    void _route;
    // Notifications come strictly from backend notification history; never fabricate client-side alerts.
    if (this.customerApi.hasLiveSession()) {
      void this.refreshNotifications();
    }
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

  sendChatMessage(_bookingId: string, _text: string): void {
    void _bookingId;
    void _text;
    // Booking messaging endpoints are not yet enabled in the backend API; do not simulate chat replies.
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

  private mapPaymentStatus(status?: string): Booking['paymentStatus'] {
    const s = (status ?? '').toLowerCase();
    if (s === 'paid' || s === 'captured' || s === 'settled') return 'paid';
    if (s === 'reserved' || s === 'authorized') return 'reserved';
    if (s === 'refunded' || s === 'released') return 'refunded';
    if (s === 'failed') return 'failed';
    return 'pending';
  }

  isOfferExpired(offer: Pick<ServiceOffer, 'status' | 'expiresAt'>): boolean {
    if (offer.status === 'expired') return true;
    if (!offer.expiresAt) return false;
    const ms = Date.parse(offer.expiresAt);
    return Number.isFinite(ms) && ms <= Date.now();
  }

  private hasValidCoordinates(address: SavedAddress | undefined): address is SavedAddress & {latitude: number; longitude: number} {
    return (
      !!address &&
      typeof address.latitude === 'number' &&
      Number.isFinite(address.latitude) &&
      address.latitude >= -90 &&
      address.latitude <= 90 &&
      typeof address.longitude === 'number' &&
      Number.isFinite(address.longitude) &&
      address.longitude >= -180 &&
      address.longitude <= 180
    );
  }

  private todayIsoDate(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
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
      const rawOps = prod.supported_operations ?? prod.supportedOperations;
      const supportedOperations = Array.isArray(rawOps) && rawOps.length > 0 ? rawOps : undefined;
      const imageUrls = this.normalizeImageUrls(prod.image_urls, prod.imageUrls);
      const explicitImg = imageUrls[0];
      const subId = prod.subcategory?.id ?? prod.subcategory_id;
      const subName =
        typeof prod.subcategory?.name === 'string' && prod.subcategory.name.trim()
          ? prod.subcategory.name.trim()
          : undefined;

      // Do not attach provider-specific or estimated prices before provider matching.
      void minPriceByProduct;

      mapped.push({
        id: prod.id,
        slug: typeof prod.slug === 'string' ? prod.slug : undefined,
        categoryId: prod.category?.id ?? prod.category_id ?? '',
        subcategoryId: subId,
        subcategoryName: subName,
        name: String(prod.name ?? 'blimi Service'),
        shortDescription: String(prod.description ?? 'Verified blimi service'),
        unitLabel: typeof prod.default_unit === 'string' ? prod.default_unit : undefined,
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
      const [bookingsRes, historyRes] = await Promise.allSettled([
        this.customerApi.listBookings(),
        this.customerApi.getBookingHistory(),
      ]);
      if (bookingsRes.status === 'rejected' && historyRes.status === 'rejected') {
        throw bookingsRes.reason;
      }
      const fallbackAddr = this.buildFallbackAddress();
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
    await this.customerApi.initializeSession();
    if (!this.customerApi.hasLiveSession()) {
      this.sessionSyncStatus.set('idle');
      return;
    }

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
        bookingId: typeof r.booking_id === 'string' ? r.booking_id : undefined,
        backendReviewId: r.id,
        authorName: this.profile().fullName,
        rating: Number(r.rating ?? 5),
        comment: String(r.comment ?? ''),
        dateLabel: r.created_at ? r.created_at.slice(0, 10) : '',
        createdAt: r.created_at,
        serviceName: String(r.service_name ?? r.provider?.public_brand_name ?? 'Service'),
      }));
      this.myReviews.set(liveReviews);
      const reviewedBookingIds = new Set(
        liveReviews.map((r) => r.bookingId).filter((id): id is string => Boolean(id)),
      );
      if (reviewedBookingIds.size > 0) {
        this.bookings.update((list) =>
          list.map((bk) =>
            reviewedBookingIds.has(bk.id) ||
            (bk.backendBookingId && reviewedBookingIds.has(bk.backendBookingId))
              ? {...bk, reviewed: true}
              : bk,
          ),
        );
      }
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

    // Keep push notification registration synchronized when browser permission is already granted.
    void this.pushNotifications.syncTokenIfGranted();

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
      await this.pushNotifications.removeDeviceToken().catch(() => undefined);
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
    this.disputes.set([]);
    this.myReviews.set([]);
    this.chatMessages.set({});
    this.popularSearches.set([]);
    this.walletAvailableBalance.set(0);
    this.walletReservedBalance.set(0);
    this.walletCurrency.set('NGN');
    this.walletStatus.set('idle');
    this.walletError.set(null);
    this.walletReservations.set([]);
    this.walletSettlements.set([]);
    this.paymentRecords.set([]);
    this.paymentsStatus.set('idle');
    this.paymentsError.set(null);
    this.pendingPaymentsByBooking.set({});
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
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(PENDING_PAYMENT_REFS_KEY);
        sessionStorage.removeItem(PENDING_WALLET_TOPUP_KEY);
      } catch {
        // Ignore storage errors
      }
    }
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
      id: `addr-${Date.now()}-${++this.addressSeq}`,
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

  setDraftItemNotes(
    service: ServiceItem,
    notes: string,
    meta?: {genderGroup?: LaundryGenderGroup; serviceOptionSlug?: string},
  ): void {
    const categoryId = service.categoryId || this.bookingDraft().categoryId;
    const clean = notes.slice(0, 300);
    const matches = (i: SelectedOrderItem) =>
      i.serviceId === service.id &&
      (!meta?.genderGroup || (i.genderGroup ?? 'shared') === meta.genderGroup) &&
      (!meta?.serviceOptionSlug || (i.serviceOptionSlug ?? '') === meta.serviceOptionSlug);
    this.updateCategoryItemsInDraft(categoryId, (items) =>
      items.map((i) => (matches(i) ? {...i, notes: clean} : i)),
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
      budgetAmount: current.budgetAmount ?? 0,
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
    const pickupKobo =
      typeof bk.pickup_fee_kobo === 'number' ? bk.pickup_fee_kobo : undefined;
    const returnKobo =
      typeof bk.return_fee_kobo === 'number' ? bk.return_fee_kobo : undefined;
    const totalReservedKobo =
      typeof bk.total_reserved_kobo === 'number' ? bk.total_reserved_kobo : undefined;
    const agreed = agreedKobo !== undefined ? Math.round(agreedKobo / 100) : 0;
    const platformFee = platformKobo !== undefined ? Math.round(platformKobo / 100) : 0;
    // Never invent a 50/50 pickup/return split locally; only populate distinct fees if returned by backend.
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
      (r) => r.bookingId === bk.id || (existing?.backendBookingId && r.bookingId === existing.backendBookingId),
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
        typeof bk.pickup_confirmed_at === 'string' ? bk.pickup_confirmed_at : existing?.pickupConfirmedAt,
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
      const text = `${row['status'] ?? ''} ${row['to_status'] ?? ''} ${row['event'] ?? ''} ${row['action'] ?? ''} ${row['step'] ?? ''}`.toLowerCase();
      if (keywords.some((kw) => text.includes(kw))) {
        return this.formatBackendStepTime(row['created_at'] ?? row['timestamp'] ?? row['updated_at']);
      }
    }
    return undefined;
  }

  private buildBackendProgressSteps(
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
        const text = `${row['status'] ?? ''} ${row['to_status'] ?? ''} ${row['event'] ?? ''} ${row['action'] ?? ''} ${row['step'] ?? ''}`.toLowerCase();
        return keywords.some((kw) => text.includes(kw));
      });
    const pickupDispatchDone = dispatches.some((d) => {
      const leg = String(d['leg'] ?? '').toLowerCase();
      const dStatus = String(d['status'] ?? '').toLowerCase();
      return (
        (!leg || leg === 'customer_to_provider') &&
        (dStatus === 'delivered' || dStatus === 'items_delivered_to_provider' || dStatus === 'completed')
      );
    });
    const returnDispatchActive = dispatches.some((d) => String(d['leg'] ?? '').toLowerCase() === 'provider_to_customer');

    const isCompleted = s === 'completed' || s === 'delivered' || s === 'items_delivered_to_recipient';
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
    const isAccepted = s !== 'cancelled' && (s !== 'pending' || historyMatches(['accept', 'confirm']) || true);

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
          this.findHistoryTimestamp(history, ['items_received', 'received', 'delivered_to_provider']) ??
          this.formatBackendStepTime(pickupConfirmedAt),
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

  private persistPendingPaymentsMap(map: Record<string, PendingPaymentTracker>): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.setItem(PENDING_PAYMENT_REFS_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota issues
    }
  }

  recordPendingPayment(
    bookingId: string,
    reference: string,
    status: PendingPaymentTracker['status'] = 'initiated',
  ): void {
    if (!bookingId || !reference.trim()) return;
    const next: Record<string, PendingPaymentTracker> = {
      ...this.pendingPaymentsByBooking(),
      [bookingId]: {
        bookingId,
        reference: reference.trim(),
        status,
        updatedAt: new Date().toISOString(),
      },
    };
    this.pendingPaymentsByBooking.set(next);
    this.persistPendingPaymentsMap(next);
  }

  getPendingPaymentForBooking(bookingId: string): PendingPaymentTracker | undefined {
    const tracker = this.pendingPaymentsByBooking()[bookingId];
    if (tracker) return tracker;
    const unresolvedFromList = this.paymentRecords().find(
      (p) =>
        p.bookingId === bookingId &&
        (p.status === 'pending' || p.status === 'successful'),
    );
    if (unresolvedFromList) {
      return {
        bookingId,
        reference: unresolvedFromList.reference,
        status: unresolvedFromList.status === 'successful' ? 'successful' : 'pending',
        updatedAt: unresolvedFromList.createdAt ?? unresolvedFromList.dateLabel,
      };
    }
    return undefined;
  }

  recordPendingWalletTopupRef(reference: string): void {
    if (!reference.trim() || typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.setItem(PENDING_WALLET_TOPUP_KEY, reference.trim());
    } catch {
      // Ignore storage issues
    }
  }

  getPendingWalletTopupRef(): string {
    if (typeof sessionStorage === 'undefined') return '';
    try {
      return sessionStorage.getItem(PENDING_WALLET_TOPUP_KEY) ?? '';
    } catch {
      return '';
    }
  }

  clearPendingWalletTopupRef(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.removeItem(PENDING_WALLET_TOPUP_KEY);
    } catch {
      // Ignore storage issues
    }
  }

  private mapPaymentStatusLabel(rawStatus?: string, paymentState?: string): TransactionRecord['status'] {
    const combined = `${paymentState ?? ''} ${rawStatus ?? ''}`.toLowerCase();
    if (combined.includes('cancel')) return 'cancelled';
    if (combined.includes('refund')) return 'refunded';
    if (combined.includes('success') || combined === 'completed' || combined === 'settled' || combined === 'paid') {
      return 'successful';
    }
    if (combined.includes('fail')) return 'failed';
    if (combined.includes('reserve')) return 'reserved';
    if (combined.includes('capture')) return 'captured';
    if (combined.includes('release')) return 'released';
    return 'pending';
  }

  private mapCustomerPaymentRow(row: CustomerPaymentRow): TransactionRecord {
    const amountKobo = Number(row.amount_kobo ?? row['gross_amount_kobo'] ?? 0);
    const ref = String(row.reference ?? row.payment_reference ?? row.id);
    const bookingId = String(row.booking_id ?? '');
    const bookingRef = String(
      row.booking_reference ?? (bookingId ? `BK-${bookingId.slice(0, 8)}` : 'KORA PAY'),
    );
    const status = this.mapPaymentStatusLabel(row.status, row.payment_state);
    return {
      id: `pay-${row.id || ref}`,
      reference: ref,
      bookingId,
      bookingReference: bookingRef,
      description: String(
        row.description ??
          (bookingId ? `Kora Pay checkout · ${bookingRef}` : 'Kora Pay transaction'),
      ),
      amount: Math.round(amountKobo / 100),
      currency: String(row.currency ?? 'NGN'),
      dateLabel: (row.paid_at ?? row.created_at ?? '').slice(0, 10),
      createdAt: row.paid_at ?? row.created_at,
      methodLabel: String(row.channel ?? row.payment_method ?? row.gateway ?? 'Kora Pay'),
      channel: row.channel ?? row.payment_method,
      settlementState: row.settlement_state,
      rawStatus: row.payment_state ?? row.status,
      failureReason: row.failure_reason,
      source: 'payment',
      status,
    };
  }

  async syncWalletFromBackend(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.walletBusy.set(true);
    this.walletStatus.set('loading');
    this.walletError.set(null);
    try {
      const [walletRes, txnsRes] = await Promise.allSettled([
        this.customerApi.getWallet(),
        this.customerApi.listWalletTransactions(),
      ]);
      if (walletRes.status === 'fulfilled') {
        const w = walletRes.value;
        const rawStatus = String(w.status ?? 'active').toLowerCase();
        if (rawStatus === 'disabled' || rawStatus === 'inactive' || rawStatus === 'suspended') {
          this.walletStatus.set('disabled');
          this.walletError.set('Wallet features are currently disabled for this account.');
        } else {
          this.walletStatus.set('ready');
          this.walletCurrency.set(String(w.currency ?? 'NGN'));
          this.walletAvailableBalance.set(Math.round(Number(w.available_balance_kobo ?? 0) / 100));
          this.walletReservedBalance.set(Math.round(Number(w.reserved_balance_kobo ?? 0) / 100));
        }
      } else {
        const apiErr = extractApiError(walletRes.reason);
        if (apiErr.statusCode === 403 || apiErr.statusCode === 404) {
          this.walletStatus.set('disabled');
          this.walletError.set('Wallet is not enabled on this backend environment.');
        } else {
          this.walletStatus.set('error');
          this.walletError.set(
            formatApiErrorMessage(walletRes.reason, 'Could not load your wallet balance right now.'),
          );
        }
      }

      if (txnsRes.status === 'fulfilled' && Array.isArray(txnsRes.value)) {
        const mapped: TransactionRecord[] = txnsRes.value.map((row) => {
          const amountKobo = Number(
            row['amount_kobo'] ?? row['gross_amount_kobo'] ?? row['net_amount_kobo'] ?? 0,
          );
          const status = this.mapPaymentStatusLabel(
            String(row['status'] ?? 'pending'),
            typeof row['payment_state'] === 'string' ? row['payment_state'] : undefined,
          );
          return {
            id: row.id,
            reference: String(row['reference'] ?? row['transaction_reference'] ?? row.id),
            bookingId: String(row['booking_id'] ?? ''),
            bookingReference: String(row['booking_reference'] ?? row['type'] ?? 'WALLET'),
            description: String(row['description'] ?? row['narration'] ?? row['type'] ?? 'Wallet transaction'),
            amount: Math.round(amountKobo / 100),
            currency: String(row['currency'] ?? 'NGN'),
            dateLabel: row.created_at ? row.created_at.slice(0, 10) : '',
            createdAt: row.created_at,
            methodLabel: String(row['payment_method'] ?? 'blimi Wallet'),
            settlementState: typeof row['settlement_state'] === 'string' ? row['settlement_state'] : undefined,
            rawStatus: typeof row['status'] === 'string' ? row['status'] : undefined,
            source: 'wallet',
            status,
          };
        });
        this.transactions.set(mapped);
      }
    } finally {
      this.walletBusy.set(false);
    }
  }

  async syncPaymentsFromBackend(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.paymentsStatus.set('loading');
    this.paymentsError.set(null);
    const [paymentsRes] = await Promise.allSettled([
      this.customerApi.listPayments(),
      this.syncWalletFromBackend(),
    ]);
    if (paymentsRes.status === 'fulfilled' && Array.isArray(paymentsRes.value)) {
      const mapped = paymentsRes.value.map((row) => this.mapCustomerPaymentRow(row));
      this.paymentRecords.set(mapped);
      // Reconcile tracked pending payments if backend list_payments already knows the terminal state.
      const tracked = {...this.pendingPaymentsByBooking()};
      let changed = false;
      for (const rec of mapped) {
        if (!rec.bookingId) continue;
        const nextStatus: PendingPaymentTracker['status'] =
          rec.status === 'successful'
            ? 'successful'
            : rec.status === 'failed'
              ? 'failed'
              : rec.status === 'cancelled'
                ? 'cancelled'
                : rec.status === 'refunded'
                  ? 'refunded'
                  : 'pending';
        const existing = tracked[rec.bookingId];
        if (!existing || existing.reference === rec.reference || nextStatus === 'successful') {
          tracked[rec.bookingId] = {
            bookingId: rec.bookingId,
            reference: rec.reference,
            status: nextStatus,
            updatedAt: rec.createdAt ?? new Date().toISOString(),
          };
          changed = true;
        }
      }
      if (changed) {
        this.pendingPaymentsByBooking.set(tracked);
        this.persistPendingPaymentsMap(tracked);
      }
      this.paymentsStatus.set('ready');
    } else if (paymentsRes.status === 'rejected') {
      this.paymentsStatus.set('error');
      this.paymentsError.set(
        formatApiErrorMessage(paymentsRes.reason, 'Could not load payment history right now.'),
      );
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
    if (this.walletStatus() === 'disabled') {
      return {ok: false, error: 'Wallet funding is currently unavailable on your account.'};
    }
    this.walletBusy.set(true);
    const amountKobo = cleanAmount * 100;
    const scope = `wallet-fund-${amountKobo}`;
    const idempotencyKey = this.getOrCreateIdempotencyKey(scope);
    try {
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
      if (reference) {
        this.recordPendingWalletTopupRef(reference);
      }
      this.clearIdempotencyKey(scope);
      return {ok: true, checkoutUrl, reference: reference || null};
    } catch (err: unknown) {
      const status = extractApiError(err).statusCode;
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        this.clearIdempotencyKey(scope);
      }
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
    forceNew = false,
  ): Promise<{
    ok: boolean;
    error?: string;
    checkoutUrl?: string | null;
    reference?: string | null;
    existingPendingReference?: string;
  }> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to complete payment.'};
    }
    const existing = this.getPendingPaymentForBooking(bookingId);
    if (!forceNew && existing && (existing.status === 'initiated' || existing.status === 'pending')) {
      return {
        ok: false,
        existingPendingReference: existing.reference,
        error: `Payment ${existing.reference} is still pending verification. Please check its status before starting another payment.`,
      };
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
      if (reference) {
        this.recordPendingPayment(bookingId, reference, 'initiated');
      }
      return {ok: true, checkoutUrl, reference: reference || null};
    } catch (err: unknown) {
      const status = extractApiError(err).statusCode;
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        this.clearIdempotencyKey(scope);
      }
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to initialize Kora Pay checkout.'),
      };
    }
  }

  async verifyPaymentReference(
    reference: string,
    bookingId?: string,
  ): Promise<{ok: boolean; data?: GETCustomerPaymentsVerifyReferenceResponse; error?: string}> {
    const cleanRef = reference.trim();
    if (!cleanRef) {
      return {ok: false, error: 'Payment reference is missing.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to verify payment status.'};
    }
    try {
      const data = await this.customerApi.verifyPayment(cleanRef);
      const pState = (data.paymentState ?? data.payment?.payment_state ?? null) as string | null;
      const rawStatus = String(data.status ?? data.payment?.status ?? '').toLowerCase();
      const isSuccess =
        pState === 'payment_successful' || data.alreadyVerified === true || data.verified === true;
      const isCancelled = rawStatus === 'cancelled' || rawStatus === 'canceled';
      const isFailed = pState === 'payment_failed' || rawStatus === 'failed';
      const isRefunded = pState === 'refunded' || pState === 'partially_refunded';

      const targetBookingId =
        bookingId ||
        (typeof data.payment?.booking_id === 'string' ? data.payment.booking_id : '') ||
        Object.values(this.pendingPaymentsByBooking()).find((p) => p.reference === cleanRef)?.bookingId ||
        '';

      if (targetBookingId) {
        const nextStatus: PendingPaymentTracker['status'] = isSuccess
          ? 'successful'
          : isCancelled
            ? 'cancelled'
            : isFailed
              ? 'failed'
              : isRefunded
                ? 'refunded'
                : 'pending';
        this.recordPendingPayment(targetBookingId, cleanRef, nextStatus);
        if (isSuccess || isCancelled || isFailed) {
          this.clearIdempotencyKey(`booking-pay-${targetBookingId}`);
        }
        if (isSuccess) {
          void this.refreshBookingFromBackend(targetBookingId);
        }
      }

      if (this.getPendingWalletTopupRef() === cleanRef && (isSuccess || isCancelled || isFailed)) {
        this.clearPendingWalletTopupRef();
      }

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
      const existing = this.getBooking(bookingId);
      const bk = await this.customerApi.getBooking(bookingId);
      const mapped = this.mapBackendBookingToModel(bk, existing?.address);
      this.bookings.update((list) => {
        const idx = list.findIndex((item) => item.id === mapped.id || item.backendBookingId === mapped.id);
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
    const deliveryFee =
      typeof offer.deliveryFeeKobo === 'number' ? Math.round(offer.deliveryFeeKobo / 100) : 0;
    const logisticsQuoted = typeof offer.deliveryFeeKobo === 'number';
    const totalAmount =
      typeof offer.estimatedTotalKobo === 'number'
        ? Math.round(offer.estimatedTotalKobo / 100)
        : platformFee !== null
          ? agreedPrice + platformFee + deliveryFee
          : null;
    return {
      agreedPrice,
      pickupDeliveryIncluded,
      pickupFee: 0,
      deliveryFee,
      platformFee,
      logisticsQuoted,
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

    const estimatedSubtotal = undefined;
    const budget = isItemized ? 0 : draft.budgetAmount ?? 0;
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

    let matchedSpecs: CustomerOrderMatch[] = [];
    let matchStatus: ServiceRequest['matchStatus'] = 'empty';
    let matchError: string | undefined;

    if (!this.hasValidCoordinates(address)) {
      throw new Error(
        'Your selected pickup address is missing exact GPS coordinates. Please pin or update it in your saved addresses before finding providers.',
      );
    }

    const todayIso = this.todayIsoDate();
    if (draft.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.scheduledDate) && draft.scheduledDate < todayIso) {
      throw new Error('Please choose today or a future date for your booking.');
    }

    const preferredDate =
      draft.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.scheduledDate)
        ? draft.scheduledDate
        : todayIso;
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
    if (requiresPickup && deliveryAddr && deliveryAddr.id !== address.id && !this.hasValidCoordinates(deliveryAddr)) {
      throw new Error(
        'Your selected return delivery address is missing exact GPS coordinates. Please pin or update it before continuing.',
      );
    }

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
      latitude: address.latitude,
      longitude: address.longitude,
      locationVerificationStatus: address.geocodingStatus === 'verified' ? 'pin_verified' : 'geocoded',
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
    newRequest.deliveryAddress = requiresPickup ? (deliveryAddr ?? address) : undefined;

    try {
      const matchQuery =
        !isItemized && budget > 0
          ? {maxPriceKobo: Math.round(budget * 100 * 1.4)}
          : undefined;
      const liveMatches: CustomerOrderMatch[] = await this.customerApi.getOrderMatches(
        createdOrder.id,
        matchQuery,
      );

      matchedSpecs = Array.isArray(liveMatches) ? liveMatches : [];
      matchStatus = matchedSpecs.length > 0 ? 'ready' : 'empty';
      this.upsertProvidersFromMatches(matchedSpecs, resolvedCategoryId, finalItems.map((i) => i.productId), primaryService?.image);
    } catch (err: unknown) {
      matchedSpecs = [];
      matchStatus = 'error';
      matchError = formatApiErrorMessage(
        err,
        'We created your order, but could not load eligible providers right now. Please retry matching.',
      );
    }

    newRequest.matchStatus = matchStatus;
    newRequest.matchError = matchError;
    this.requests.update((list) => [newRequest, ...list]);

    const finalReqId = newRequest.id;
    const newOffers = this.mapMatchesToOffers(matchedSpecs, finalReqId, {
      scheduledDate: preferredDate,
      scheduledSlot: isInstant ? 'Priority dispatch' : draft.scheduledSlot,
      isInstant,
      serviceName,
    });

    if (newOffers.length > 0) {
      this.offers.update((list) => [...newOffers, ...list]);
    }

    this.clearDraftCategoryItems(categoryId);
    this.persist();
    return newRequest;
  }

  private upsertProvidersFromMatches(
    liveMatches: CustomerOrderMatch[],
    categoryId: string,
    serviceIds: string[],
    fallbackCoverImage?: string,
  ): void {
    if (liveMatches.length === 0) return;
    const categoryName = this.getCategory(categoryId)?.name ?? 'Service';
    this.providers.update((existing) => {
      const next = [...existing];
      for (const m of liveMatches) {
        const branchAddr = m.branchAddress?.trim() ?? '';
        const branchLat =
          typeof m.branchLatitude === 'number' && Number.isFinite(m.branchLatitude)
            ? m.branchLatitude
            : undefined;
        const branchLng =
          typeof m.branchLongitude === 'number' && Number.isFinite(m.branchLongitude)
            ? m.branchLongitude
            : undefined;
        const idx = next.findIndex((p) => p.id === m.providerId);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            name: m.publicBrandName || next[idx].name,
            verified: m.verificationStatus === 'verified',
            rating: m.ratingAvg ?? next[idx].rating,
            reviewCount: m.reviewCount ?? next[idx].reviewCount,
            availability: m.isAvailable ? 'Available' : 'Currently unavailable',
            facilityAddress: branchAddr
              ? {
                  street: branchAddr,
                  area: m.branchName ?? '',
                  city: '',
                  latitude: branchLat ?? next[idx].facilityAddress.latitude,
                  longitude: branchLng ?? next[idx].facilityAddress.longitude,
                }
              : {
                  ...next[idx].facilityAddress,
                  latitude: branchLat ?? next[idx].facilityAddress.latitude,
                  longitude: branchLng ?? next[idx].facilityAddress.longitude,
                },
          };
          continue;
        }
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
          // Never substitute the customer's pickup address as the provider's branch address.
          facilityAddress: branchAddr
            ? {
                street: branchAddr,
                area: m.branchName ?? '',
                city: '',
                latitude: branchLat,
                longitude: branchLng,
              }
            : {street: '', area: '', city: '', latitude: branchLat, longitude: branchLng},
          verified: m.verificationStatus === 'verified',
          rating: m.ratingAvg || 0,
          reviewCount: m.reviewCount || 0,
          mainCategoryId: categoryId,
          mainCategoryName: categoryName,
          serviceIds,
          operatingAreas: [],
          distanceByArea: {},
          about: `${m.completedJobsCount} completed bookings on blimi.`,
          availability: m.isAvailable ? 'Available' : 'Currently unavailable',
          coverImage: fallbackCoverImage ?? IMG_CLEANING,
          portfolioImages: [],
          reviews: [],
        });
      }
      return next;
    });
  }

  private mapMatchesToOffers(
    matches: CustomerOrderMatch[],
    requestId: string,
    opts: {scheduledDate: string; scheduledSlot: string; isInstant?: boolean; serviceName?: string},
  ): ServiceOffer[] {
    return matches.map((m, index) => {
      const distanceKm =
        typeof m.distanceKm === 'number' && Number.isFinite(m.distanceKm)
          ? Number(m.distanceKm.toFixed(1))
          : undefined;
      const status: ServiceOffer['status'] =
        m.expiresAt && Date.parse(m.expiresAt) <= Date.now() ? 'expired' : 'pending';
      const availabilityText = m.isAvailable ? 'Available' : 'Currently unavailable';
      const msg = opts.isInstant && opts.serviceName
        ? `Ready for ${opts.serviceName}${distanceKm !== undefined ? ` (${distanceKm} km away)` : ''}.`
        : `${availabilityText}${distanceKm !== undefined ? ` · ${distanceKm} km away` : ''}.`;

      return {
        id: `off-${m.providerId}-${Date.now()}-${index}`,
        requestId,
        providerId: m.providerId,
        proposedPrice: Math.round((m.subtotalKobo || m.estimatedTotalKobo || 0) / 100),
        distanceKm,
        subtotalKobo: m.subtotalKobo,
        platformFeeKobo: m.platformFeeKobo,
        deliveryFeeKobo: m.deliveryFeeKobo,
        estimatedTotalKobo: m.estimatedTotalKobo,
        lineItems: m.lineItems,
        verificationStatus: m.verificationStatus,
        isAvailable: m.isAvailable,
        matchScore: m.matchScore,
        ratingAvg: m.ratingAvg,
        reviewCount: m.reviewCount,
        completedJobsCount: m.completedJobsCount,
        providerType: m.providerType,
        branchId: m.branchId,
        branchName: m.branchName,
        branchAddress: m.branchAddress,
        branchLatitude: m.branchLatitude,
        branchLongitude: m.branchLongitude,
        expiresAt: m.expiresAt,
        availabilityLabel: `${opts.scheduledDate} · ${opts.scheduledSlot}`,
        message: msg,
        createdAt: 'Just now',
        status,
        history: [],
      };
    });
  }

  async loadOrderMatchesWithCustomerApi(
    requestId: string,
  ): Promise<{ok: boolean; count?: number; error?: string}> {
    const req = this.getRequest(requestId);
    if (!req?.backendOrderId || !this.customerApi.hasLiveSession()) {
      return {ok: true, count: this.getOffersForRequest(requestId).length};
    }
    try {
      const liveMatches = await this.customerApi.getOrderMatches(req.backendOrderId);
      const safeMatches = Array.isArray(liveMatches) ? liveMatches : [];
      this.upsertProvidersFromMatches(safeMatches, req.categoryId, req.serviceId ? [req.serviceId] : []);
      const loadedOffers = this.mapMatchesToOffers(safeMatches, req.id, {
        scheduledDate: req.scheduledDate,
        scheduledSlot: req.scheduledSlot,
        isInstant: req.bookingMode === 'instant',
        serviceName: req.serviceName,
      });
      this.offers.update((list) => [
        ...loadedOffers,
        ...list.filter((o) => o.requestId !== req.id),
      ]);
      this.requests.update((list) =>
        list.map((r) =>
          r.id === req.id
            ? {
                ...r,
                matchStatus: loadedOffers.length > 0 ? 'ready' : 'empty',
                matchError: undefined,
              }
            : r,
        ),
      );
      this.persist();
      return {ok: true, count: loadedOffers.length};
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(err, 'Unable to load eligible providers right now.');
      this.requests.update((list) =>
        list.map((r) => (r.id === req.id ? {...r, matchStatus: 'error', matchError: msg} : r)),
      );
      this.persist();
      return {ok: false, error: msg};
    }
  }

  async refreshOrderMatchesWithCustomerApi(
    requestId: string,
  ): Promise<{ok: boolean; count?: number; error?: string}> {
    const req = this.getRequest(requestId);
    if (!req?.backendOrderId || !this.customerApi.hasLiveSession()) {
      return {ok: true, count: this.getOffersForRequest(requestId).length};
    }
    try {
      const liveMatches = await this.customerApi.refreshOrderMatches(req.backendOrderId);
      const safeMatches = Array.isArray(liveMatches) ? liveMatches : [];
      this.upsertProvidersFromMatches(safeMatches, req.categoryId, req.serviceId ? [req.serviceId] : []);
      const refreshedOffers = this.mapMatchesToOffers(safeMatches, req.id, {
        scheduledDate: req.scheduledDate,
        scheduledSlot: req.scheduledSlot,
        isInstant: req.bookingMode === 'instant',
        serviceName: req.serviceName,
      });
      // Always replace cached offers with authoritative backend result (including empty []).
      this.offers.update((list) => [
        ...refreshedOffers,
        ...list.filter((o) => o.requestId !== req.id),
      ]);
      this.requests.update((list) =>
        list.map((r) =>
          r.id === req.id
            ? {
                ...r,
                matchStatus: refreshedOffers.length > 0 ? 'ready' : 'empty',
                matchError: undefined,
              }
            : r,
        ),
      );
      this.persist();
      return {ok: true, count: refreshedOffers.length};
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(err, 'Unable to refresh provider matches.');
      this.requests.update((list) =>
        list.map((r) => (r.id === req.id ? {...r, matchStatus: 'error', matchError: msg} : r)),
      );
      this.persist();
      return {ok: false, error: msg};
    }
  }

  submitCounteroffer(): void {
    // Phase 3 uses fixed provider catalogue offers only; custom quotations and counteroffers are disabled.
  }

  async confirmOrderFromOffer(
    offerId: string,
    deliveryRecipient?: DeliveryRecipient,
    paymentMethod: 'wallet' | 'kora' = 'kora',
    deliveryAddressId?: string,
  ): Promise<{
    ok: boolean;
    errorKind?: 'expired' | 'unavailable' | 'rejected' | 'network' | 'validation';
    insufficientFunds?: boolean;
    shortfall?: number;
    error?: string;
    booking?: Booking;
    paymentUrl?: string | null;
    paymentReference?: string | null;
  }> {
    const offer = this.getOffer(offerId);
    if (!offer) return {ok: false, errorKind: 'validation', error: 'Offer not found.'};
    const req = this.getRequest(offer.requestId);
    if (!req) return {ok: false, errorKind: 'validation', error: 'Request not found.'};
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, errorKind: 'validation', error: 'Please sign in to confirm and book this order.'};
    }
    if (!req.backendOrderId) {
      return {
        ok: false,
        errorKind: 'validation',
        error: 'This request is missing a backend order reference. Please submit it again.',
      };
    }
    if (this.isOfferExpired(offer)) {
      return {
        ok: false,
        errorKind: 'expired',
        error: 'This provider offer has expired. Please refresh matches to see current offers.',
      };
    }
    if (offer.isAvailable === false) {
      return {
        ok: false,
        errorKind: 'unavailable',
        error: 'This provider is no longer available for this booking. Please choose another provider or refresh matches.',
      };
    }

    const amounts = this.estimatedOrderAmounts(offerId);
    if (paymentMethod === 'wallet' && amounts?.totalAmount !== null && amounts?.totalAmount !== undefined) {
      const available = this.walletAvailableBalance();
      if (available < amounts.totalAmount) {
        return {
          ok: false,
          errorKind: 'validation',
          insufficientFunds: true,
          shortfall: amounts.totalAmount - available,
          error: 'Insufficient wallet balance. Fund your wallet or pay with Kora Pay.',
        };
      }
    }

    const selectedReturnAddr = deliveryAddressId
      ? this.addresses().find((a) => a.id === deliveryAddressId)
      : req.deliveryAddress;
    if (selectedReturnAddr) {
      this.requests.update((list) =>
        list.map((r) => (r.id === req.id ? {...r, deliveryAddress: selectedReturnAddr} : r)),
      );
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
        deliveryFeeKobo: offer.deliveryFeeKobo,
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

      if (booking && paymentReference && paymentMethod === 'kora') {
        this.recordPendingPayment(booking.id, paymentReference, 'initiated');
      }

      this.clearIdempotencyKey(scope);
      void this.syncWalletFromBackend();

      if (!booking) {
        return {
          ok: false,
          errorKind: 'rejected',
          error: 'Booking was created on server but could not be mapped locally. Check My Bookings before retrying.',
        };
      }
      return {
        ok: true,
        booking,
        paymentUrl,
        paymentReference: paymentReference || null,
      };
    } catch (err: unknown) {
      const apiErr = extractApiError(err);
      const status = apiErr.statusCode;
      const lowerMsg = formatApiErrorMessage(err, '').toLowerCase();

      if (status === 410 || lowerMsg.includes('expired')) {
        this.clearIdempotencyKey(scope);
        this.offers.update((list) =>
          list.map((o) => (o.id === offerId ? {...o, status: 'expired'} : o)),
        );
        this.persist();
        return {
          ok: false,
          errorKind: 'expired',
          error: 'This offer has expired. Please refresh matches to get updated provider offers.',
        };
      }
      if (status === 409 || lowerMsg.includes('unavailable') || lowerMsg.includes('not available')) {
        this.clearIdempotencyKey(scope);
        this.offers.update((list) =>
          list.map((o) => (o.id === offerId ? {...o, isAvailable: false} : o)),
        );
        this.persist();
        return {
          ok: false,
          errorKind: 'unavailable',
          error: 'This provider is no longer available. Please refresh matches or pick another provider.',
        };
      }
      if (status === 0 || status === 408 || status === 502 || status === 503 || status === 504) {
        // Keep the idempotency key so a safe retry cannot create a duplicate booking.
        return {
          ok: false,
          errorKind: 'network',
          error: 'Connection interrupted while confirming your booking. Your request has been kept safe — check My Bookings or retry with the same confirmation.',
        };
      }
      if (status >= 400 && status < 500) {
        this.clearIdempotencyKey(scope);
        return {
          ok: false,
          errorKind: 'rejected',
          error: formatApiErrorMessage(err, 'The server could not accept this provider selection.'),
        };
      }
      return {
        ok: false,
        errorKind: 'network',
        error: formatApiErrorMessage(err, 'Unable to confirm order right now. Please check My Bookings before trying again.'),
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
    const pickupKobo =
      typeof bk?.pickup_fee_kobo === 'number' ? bk.pickup_fee_kobo : undefined;
    const returnKobo =
      typeof bk?.return_fee_kobo === 'number' ? bk.return_fee_kobo : undefined;
    const totalReservedKobo =
      typeof bk?.total_reserved_kobo === 'number' ? bk.total_reserved_kobo : offer.estimatedTotalKobo;

    const agreedPrice = agreedKobo !== undefined ? Math.round(agreedKobo / 100) : offer.proposedPrice;
    const platformFee = platformKobo !== undefined ? Math.round(platformKobo / 100) : 0;
    const pickupFee = pickupKobo !== undefined ? Math.round(pickupKobo / 100) : 0;
    const deliveryFee = returnKobo !== undefined ? Math.round(returnKobo / 100) : 0;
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
      branchName: typeof bk?.branch_name === 'string' ? bk.branch_name : offer.branchName,
      branchAddress: typeof bk?.branch_address === 'string' ? bk.branch_address : offer.branchAddress,
      branchLatitude:
        typeof bk?.branch_latitude === 'number' && Number.isFinite(bk.branch_latitude)
          ? bk.branch_latitude
          : offer.branchLatitude,
      branchLongitude:
        typeof bk?.branch_longitude === 'number' && Number.isFinite(bk.branch_longitude)
          ? bk.branch_longitude
          : offer.branchLongitude,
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
      pickupFeeKobo: pickupKobo,
      returnFeeKobo: returnKobo,
      totalReservedKobo,
      pickupDeliveryIncluded,
      pickupFee,
      deliveryFee,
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
    void this.refreshNotifications();
    this.persist();
    return newBooking;
  }

  async captureOrderPayment(bookingId: string): Promise<void> {
    // Settlement & ledger capture happen strictly on the backend; sync authoritative state from APIs.
    if (!this.customerApi.hasLiveSession()) return;
    await Promise.allSettled([
      this.refreshBookingFromBackend(bookingId),
      this.syncWalletFromBackend(),
    ]);
  }

  async confirmDeliveryWithBackend(
    bookingId: string,
    payload?: {pin?: string; notes?: string},
  ): Promise<{
    ok: boolean;
    error?: string;
    holdUntil?: string;
    transactionRef?: string;
    booking?: Booking;
  }> {
    const existing = this.getBooking(bookingId);
    const resolvedId = existing?.backendBookingId ?? bookingId;
    if (!resolvedId) {
      return {ok: false, error: 'Booking reference is missing.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to confirm delivery and complete this booking.'};
    }

    try {
      const res = await this.customerApi.confirmLogisticsDelivery(resolvedId, {
        pin: payload?.pin?.trim() || undefined,
        notes: payload?.notes?.trim() || undefined,
      });

      const holdUntil =
        typeof res.capture?.holdUntil === 'string' ? res.capture.holdUntil : undefined;
      const transactionRef =
        typeof res.capture?.reference === 'string'
          ? res.capture.reference
          : typeof res.capture?.transactionId === 'string'
            ? res.capture.transactionId
            : undefined;
      const backendBookingRow = res.booking as CustomerBookingRow | undefined;
      const confirmedAt =
        (typeof backendBookingRow?.['delivery_confirmed_at'] === 'string'
          ? String(backendBookingRow['delivery_confirmed_at'])
          : typeof backendBookingRow?.['completed_at'] === 'string'
            ? String(backendBookingRow['completed_at'])
            : undefined) ?? new Date().toISOString();

      this.bookings.update((list) =>
        list.map((b) =>
          b.id === bookingId || b.backendBookingId === resolvedId
            ? {
                ...b,
                status: backendBookingRow?.status
                  ? this.mapBookingStatus(String(backendBookingRow.status))
                  : 'completed',
                backendStatus:
                  typeof backendBookingRow?.status === 'string'
                    ? backendBookingRow.status
                    : b.backendStatus ?? 'completed',
                customerConfirmed: true,
                deliveryConfirmedAt: confirmedAt,
                payoutHoldUntil: holdUntil ?? b.payoutHoldUntil,
                deliveryTransactionRef: transactionRef ?? b.deliveryTransactionRef,
                liveLocationEnabled: false,
              }
            : b,
        ),
      );

      await Promise.allSettled([
        this.refreshBookingFromBackend(resolvedId),
        this.syncWalletFromBackend(),
      ]);
      this.persist();
      const updated = this.getBooking(bookingId) ?? this.getBooking(resolvedId);
      return {ok: true, holdUntil, transactionRef, booking: updated};
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Could not confirm delivery with server.'),
      };
    }
  }

  cancelBooking(bookingId: string): void {
    const existing = this.getBooking(bookingId);
    if (existing?.backendBookingId && this.customerApi.hasLiveSession()) {
      void this.customerApi
        .cancelBooking(existing.backendBookingId, {
          reason: 'Customer cancelled via blimi Customer app',
        })
        .then(() => Promise.allSettled([this.refreshBookingFromBackend(bookingId), this.syncWalletFromBackend()]))
        .catch(() => undefined);
    }

    this.bookings.update((list) =>
      list.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'cancelled',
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
        await Promise.allSettled([
          this.refreshBookingFromBackend(bookingId),
          this.syncWalletFromBackend(),
        ]);
      } catch (err: unknown) {
        return {ok: false, error: formatApiErrorMessage(err, 'Unable to cancel booking.')};
      }
    }
    this.bookings.update((list) =>
      list.map((b) => (b.id === bookingId ? {...b, status: 'cancelled'} : b)),
    );
    this.persist();
    return {ok: true};
  }

  async openDisputeWithCustomerApi(
    bookingId: string,
    reason: string,
    description: string,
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
      void this.refreshBookingFromBackend(targetBookingId);
      void this.refreshNotifications();
      return {ok: true, dispute: record};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to open dispute.')};
    }
  }

  processCheckout(bookingId: string): {success: boolean; transaction: TransactionRecord} {
    // Simulated local checkout is disabled; all payments must go through Kora Pay or backend wallet APIs.
    const booking = this.getBooking(bookingId);
    const total = booking ? (this.getBackendCheckoutTotal(booking) ?? 0) : 0;
    const txn: TransactionRecord = {
      id: `txn-blocked-${Date.now()}`,
      reference: 'BACKEND-VERIFICATION-REQUIRED',
      bookingId,
      bookingReference: booking?.reference ?? 'BK',
      description: `${booking?.serviceName ?? 'Service'} · Requires backend Kora Pay verification`,
      amount: total,
      dateLabel: new Date().toISOString().slice(0, 10),
      methodLabel: 'Kora Pay',
      status: 'pending',
    };
    return {success: false, transaction: txn};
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

  async refreshReviewsFromBackend(): Promise<ProviderReview[]> {
    if (!this.customerApi.hasLiveSession()) return this.myReviews();
    try {
      const rows = await this.customerApi.listReviews();
      const liveReviews: ProviderReview[] = rows.map((r) => ({
        id: r.id,
        bookingId: typeof r.booking_id === 'string' ? r.booking_id : undefined,
        backendReviewId: r.id,
        authorName: this.profile().fullName,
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
      this.persist();
      return liveReviews;
    } catch {
      return this.myReviews();
    }
  }

  submitReview(
    bookingId: string,
    rating: number,
    comment: string,
    photoUrl?: string,
    backendReviewId?: string,
  ): void {
    const booking = this.getBooking(bookingId);
    if (!booking) return;
    const today = new Date().toISOString().slice(0, 10);
    const review: ProviderReview = {
      id: backendReviewId || `rev-${Date.now()}`,
      bookingId: booking.backendBookingId ?? booking.id,
      backendReviewId,
      authorName: this.profile().fullName,
      rating,
      comment: comment.trim(),
      dateLabel: today,
      createdAt: new Date().toISOString(),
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

    this.myReviews.update((list) => {
      const filtered = list.filter((item) => item.bookingId !== review.bookingId);
      return [review, ...filtered];
    });
    this.bookings.update((list) =>
      list.map((b) => (b.id === booking.id ? {...b, reviewed: true} : b)),
    );
    this.persist();
  }

  async submitReviewWithCustomerApi(
    bookingId: string,
    rating: number,
    comment: string,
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
      this.submitReview(
        booking.id,
        rating,
        comment,
        photoUrl,
        typeof created?.id === 'string' ? created.id : undefined,
      );
      await Promise.allSettled([
        this.refreshReviewsFromBackend(),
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
        await this.refreshReviewsFromBackend();
        return {
          ok: false,
          alreadyReviewed: true,
          error: formatApiErrorMessage(err, 'You have already reviewed this booking.'),
        };
      }
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to submit review.')};
    }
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

  async markNotificationRead(id: string): Promise<{ok: boolean; error?: string}> {
    if (this.customerApi.hasLiveSession()) {
      try {
        await this.customerApi.markNotificationRead(id);
      } catch (err: unknown) {
        return {
          ok: false,
          error: formatApiErrorMessage(err, 'Could not mark notification as read.'),
        };
      }
    }
    this.notifications.update((list) =>
      list.map((n) => (n.id === id ? {...n, read: true} : n)),
    );
    this.persist();
    return {ok: true};
  }

  async markAllNotificationsRead(): Promise<{ok: boolean; error?: string}> {
    const unreadIds = this.notifications()
      .filter((n) => !n.read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return {ok: true};

    if (this.customerApi.hasLiveSession()) {
      const results = await Promise.allSettled(
        unreadIds.map((id) => this.customerApi.markNotificationRead(id).then(() => id)),
      );
      const succeededIds = new Set<string>();
      for (const r of results) {
        if (r.status === 'fulfilled') {
          succeededIds.add(r.value);
        }
      }
      if (succeededIds.size > 0) {
        this.notifications.update((list) =>
          list.map((n) => (succeededIds.has(n.id) ? {...n, read: true} : n)),
        );
        this.persist();
      }
      if (succeededIds.size < unreadIds.length) {
        return {
          ok: false,
          error: 'Some notifications could not be marked as read. Please retry.',
        };
      }
      return {ok: true};
    }

    this.notifications.update((list) => list.map((n) => ({...n, read: true})));
    this.persist();
    return {ok: true};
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
    await this.customerApi.initializeSession();
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to update your profile.'};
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
      phone: patch.phone !== undefined ? phone : undefined,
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

  submitSupportTicket(_subject: string, _description: string, _bookingReference?: string): void {
    void _subject;
    void _description;
    void _bookingReference;
    // Customer support ticket endpoints are not yet enabled in the backend API; never fabricate local tickets.
  }
}
