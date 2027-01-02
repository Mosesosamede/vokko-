import {computed, effect, inject, Injectable, signal} from '@angular/core';
import {AuthStore} from './auth-store';
import {BookingsStore} from './bookings-store';
import {
  buildOrderPayloadItems,
  buildVariationGroupFromRows,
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
import {ChatStore} from './chat-store';
import {
  CataloguePaginationMeta,
  CreateOrderDto,
  CustomerBookingRow,
  CustomerCategoryRow,
  CustomerOrderMatch,
  CustomerProductRow,
  CustomerProductVariationRow,
  CustomerRegisterDto,
  CustomerServiceGroupRow,
  CustomerServiceOfferingRow,
  CustomerServiceOperationRow,
  CustomerSubcategoryRow,
  GETCustomerPaymentsVerifyReferenceResponse,
  LoginDto,
  ServiceOperation,
} from './customer-api.models';
import {
  CustomerApiService,
  extractApiError,
  formatApiErrorMessage,
  sanitizeExternalHttpsUrl,
} from './customer-api.service';
import {
  IMG_CARPET,
  IMG_CLEANING,
  IMG_LAUNDRY,
  IMG_OFFICE,
  IMG_SOFA,
} from './media-assets';
import {
  Booking,
  BookingChatMessage,
  BookingDraft,
  BookingMode,
  CustomerDisputeRecord,
  CustomerProfile,
  DeliveryRecipient,
  LaundryGenderGroup,
  PaymentMethod,
  ProviderBrand,
  ProviderReview,
  SavedAddress,
  SelectedOrderItem,
  ServiceCategory,
  ServiceGroup,
  ServiceItem,
  ServiceOffer,
  ServiceRequest,
  ServiceSubcategory,
  TransactionRecord,
} from './models';
import {PushNotificationsService} from './push-notifications.service';
import {PendingPaymentTracker, WalletStore} from './wallet-store';

export type {PendingPaymentTracker} from './wallet-store';
export {DEFAULT_NO_SHOW_FEE} from './bookings-store';

const LEGACY_MOCK_STORAGE_KEY = 'vokko_marketplace_state_v1';
const RECENT_SEARCHES_KEY = 'vokko_recent_searches_v1';
const THEME_STORAGE_KEY = 'vokko_theme_v1';
// Public-only catalogue cache (never stores auth tokens, wallet balances, payment methods, or PII).
const PUBLIC_CATALOGUE_CACHE_KEY = 'blimi_public_catalogue_cache_v1';
const CATALOGUE_CACHE_TTL_MS = 5 * 60 * 1000;

interface PublicCatalogueCacheSnapshot {
  savedAt: number;
  serviceGroups?: ServiceGroup[];
  categories: ServiceCategory[];
  subcategories: ServiceSubcategory[];
  services: ServiceItem[];
  serviceOperations?: CustomerServiceOperationRow[];
}

// Never invent hardcoded platform, pickup, delivery, or no-show fees; authoritative values come from backend APIs.
export const DEFAULT_PICKUP_FEE = 0;
export const DEFAULT_DELIVERY_FEE = 0;

@Injectable({providedIn: 'root'})
export class VokkoStore {
  readonly customerApi = inject(CustomerApiService);
  readonly pushNotifications = inject(PushNotificationsService);
  readonly authStore = inject(AuthStore);
  readonly bookingsStore = inject(BookingsStore);
  readonly walletStore = inject(WalletStore);
  readonly chatStore = inject(ChatStore);

  // Catalogue & provider state
  readonly serviceGroups = signal<ServiceGroup[]>([]);
  readonly categories = signal<ServiceCategory[]>([]);
  readonly subcategories = signal<ServiceSubcategory[]>([]);
  readonly services = signal<ServiceItem[]>([]);
  readonly serviceOperations = signal<CustomerServiceOperationRow[]>([]);
  readonly providers = signal<ProviderBrand[]>([]);
  readonly recentSearches = signal<string[]>([]);
  readonly popularSearches = signal<string[]>([]);
  readonly liveApiSynced = signal<boolean>(false);

  // Aliased domain store signals (single source of truth, zero duplicate state)
  readonly isAuthenticated = this.authStore.isAuthenticated;
  readonly profile = this.authStore.profile;
  readonly addresses = this.authStore.addresses;
  readonly activeAddressId = this.authStore.activeAddressId;
  readonly notifications = this.authStore.notifications;
  readonly profileStatus = this.authStore.profileStatus;
  readonly profileError = this.authStore.profileError;
  readonly addressesStatus = this.authStore.addressesStatus;
  readonly addressesError = this.authStore.addressesError;
  readonly notificationsStatus = this.authStore.notificationsStatus;
  readonly notificationsError = this.authStore.notificationsError;
  readonly activeAddress = this.authStore.activeAddress;
  readonly unreadNotificationCount = this.authStore.unreadNotificationCount;

  readonly requests = this.bookingsStore.requests;
  readonly offers = this.bookingsStore.offers;
  readonly bookings = this.bookingsStore.bookings;
  readonly disputes = this.bookingsStore.disputes;
  readonly myReviews = this.bookingsStore.myReviews;
  readonly bookingDraft = this.bookingsStore.bookingDraft;
  readonly bookingsStatus = this.bookingsStore.bookingsStatus;
  readonly bookingsError = this.bookingsStore.bookingsError;
  readonly activeBookingReference = this.bookingsStore.activeBookingReference;
  readonly openRequests = this.bookingsStore.openRequests;
  readonly completedBookingsForRebook = this.bookingsStore.completedBookingsForRebook;
  readonly activeBookings = this.bookingsStore.activeBookings;
  readonly primaryActiveBooking = this.bookingsStore.primaryActiveBooking;
  readonly recentBookings = this.bookingsStore.recentBookings;

  readonly paymentMethods = this.walletStore.paymentMethods;
  readonly transactions = this.walletStore.transactions;
  readonly walletAvailableBalance = this.walletStore.walletAvailableBalance;
  readonly walletReservedBalance = this.walletStore.walletReservedBalance;
  readonly walletCurrency = this.walletStore.walletCurrency;
  readonly walletStatus = this.walletStore.walletStatus;
  readonly walletError = this.walletStore.walletError;
  readonly walletReservations = this.walletStore.walletReservations;
  readonly walletSettlements = this.walletStore.walletSettlements;
  readonly walletBusy = this.walletStore.walletBusy;
  readonly paymentRecords = this.walletStore.paymentRecords;
  readonly paymentsStatus = this.walletStore.paymentsStatus;
  readonly paymentsError = this.walletStore.paymentsError;
  readonly pendingPaymentsByBooking = this.walletStore.pendingPaymentsByBooking;

  readonly chatMessages = this.chatStore.chatMessages;
  readonly tickets = this.chatStore.tickets;

  // Theme & session-only UI flags
  readonly darkMode = signal<boolean>(true);
  readonly smartPopupDismissedInSession = signal<boolean>(false);
  readonly catalogueStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly catalogueError = signal<string | null>(null);
  readonly catalogueUsingCache = signal<boolean>(false);
  readonly sessionSyncStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly sessionSyncError = signal<string | null>(null);
  readonly isOffline = signal<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );

  private catalogueLoadPromise: Promise<void> | null = null;
  private sessionSyncPromise: Promise<void> | null = null;
  private orderSubmitPromise: Promise<ServiceRequest> | null = null;
  private minPriceByProductCache = new Map<string, number>();
  private hydratedProductDetails = new Set<string>();
  private productDetailsInFlight = new Map<string, Promise<ServiceItem | undefined>>();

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

  readonly nearbyProviders = computed(() => {
    const area = this.activeAddress()?.area ?? '';
    if (!area) return [...this.providers()];
    return [...this.providers()]
      .filter((p) => p.operatingAreas.includes(area))
      .sort((a, b) => (a.distanceByArea[area] ?? 99) - (b.distanceByArea[area] ?? 99));
  });

  constructor() {
    this.restoreTheme();
    this.restoreState();
    this.registerConnectivityListeners();

    effect(() => {
      const status = this.customerApi.sessionStatus();
      if (status === 'authenticated') {
        this.authStore.isAuthenticated.set(true);
      } else if (status === 'unauthenticated') {
        this.authStore.isAuthenticated.set(false);
      }
    });

    void this.customerApi.initializeSession().then(() => {
      if (this.customerApi.hasLiveSession()) {
        this.authStore.isAuthenticated.set(true);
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

  // Theme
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
        if (saved === 'light') enabled = false;
        else if (saved === 'dark') enabled = true;
      } catch {
        // Ignore storage errors
      }
    }
    this.darkMode.set(enabled);
    this.applyThemeClass(enabled);
  }

  private applyThemeClass(isDark: boolean): void {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', isDark);
  }

  private restoreState(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(LEGACY_MOCK_STORAGE_KEY);
        const rawSearches = localStorage.getItem(RECENT_SEARCHES_KEY);
        if (rawSearches) {
          const parsed = JSON.parse(rawSearches);
          if (Array.isArray(parsed)) {
            this.recentSearches.set(
              parsed.filter((s): s is string => typeof s === 'string').slice(0, 6),
            );
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    this.bookingsStore.restoreFromStorage();
    this.authStore.restoreFromStorage();
  }

  private persist(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(this.recentSearches()));
      } catch {
        // Ignore storage errors
      }
    }
    this.bookingsStore.persistToStorage();
    this.authStore.persistToStorage();
  }

  // Formatting & lookups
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
    return this.bookingsStore.getRequest(id);
  }

  getOffersForRequest(requestId: string): ServiceOffer[] {
    return this.bookingsStore.getOffersForRequest(requestId);
  }

  getOffer(offerId: string): ServiceOffer | undefined {
    return this.bookingsStore.getOffer(offerId);
  }

  getBooking(bookingId: string): Booking | undefined {
    return this.bookingsStore.getBooking(bookingId);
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

  estimatePlatformFee(): number | null {
    return null;
  }

  getBackendCheckoutTotal(booking: Booking): number | null {
    return this.bookingsStore.getBackendCheckoutTotal(booking);
  }

  getBookingTotal(booking: Booking): number {
    return this.bookingsStore.getBookingTotal(booking);
  }

  isOfferExpired(offer: Pick<ServiceOffer, 'status' | 'expiresAt'>): boolean {
    return this.bookingsStore.isOfferExpired(offer);
  }

  // Booking toggles & notifications
  toggleBookingPickupDelivery(bookingId: string): void {
    this.bookingsStore.toggleBookingPickupDelivery(bookingId);
  }

  updateBookingDeliveryRecipient(
    bookingId: string,
    recipient: DeliveryRecipient | undefined,
  ): void {
    this.bookingsStore.updateBookingDeliveryRecipient(bookingId, recipient);
  }

  pushLogisticsNotification(_title: string, _description: string, _route: string): void {
    void _title;
    void _description;
    void _route;
    if (this.customerApi.hasLiveSession()) {
      void this.refreshNotifications();
    }
  }

  syncBookingAfterPickupVerified(bookingId: string, timestamp: string): void {
    this.bookingsStore.syncBookingAfterPickupVerified(bookingId, timestamp);
  }

  syncBookingAfterDeliveryVerified(
    bookingId: string,
    legType: 'customer_to_provider' | 'provider_to_customer',
    timestamp: string,
  ): void {
    this.bookingsStore.syncBookingAfterDeliveryVerified(bookingId, legType, timestamp);
  }

  toggleBookingNoShowFee(bookingId: string): void {
    this.bookingsStore.toggleBookingNoShowFee(bookingId);
  }

  // Chat & Support delegation
  getChatMessages(bookingId: string): BookingChatMessage[] {
    return this.chatStore.getChatMessages(bookingId);
  }

  sendChatMessage(bookingId: string, text: string): void {
    this.chatStore.sendChatMessage(bookingId, text);
  }

  submitSupportTicket(subject: string, description: string, bookingReference?: string): void {
    this.chatStore.submitSupportTicket(subject, description, bookingReference);
  }

  // Auth delegation
  login(emailOrPhone: string): void {
    this.authStore.loginLocal(emailOrPhone);
  }

  register(fullName: string, email: string, phone: string): void {
    this.authStore.registerLocal(fullName, email, phone);
  }

  loginWithCustomerApi(dto: LoginDto): Promise<{ok: boolean; error?: string}> {
    return this.authStore.loginWithCustomerApi(dto, () => this.syncCustomerSessionData());
  }

  registerWithCustomerApi(
    dto: CustomerRegisterDto,
  ): Promise<{ok: boolean; emailVerificationRequired?: boolean; error?: string}> {
    return this.authStore.registerWithCustomerApi(dto, () => {
      void this.syncCustomerSessionData();
    });
  }

  verifyEmailWithCustomerApi(email: string, token: string): Promise<{ok: boolean; error?: string}> {
    return this.authStore.verifyEmailWithCustomerApi(email, token, () => {
      void this.syncCustomerSessionData();
    });
  }

  resendVerificationEmailWithCustomerApi(
    email: string,
  ): Promise<{ok: boolean; message?: string; error?: string}> {
    return this.authStore.resendVerificationEmailWithCustomerApi(email);
  }

  verifyPhoneWithCustomerApi(phone: string, token: string): Promise<{ok: boolean; error?: string}> {
    return this.authStore.verifyPhoneWithCustomerApi(phone, token);
  }

  forgotPasswordWithCustomerApi(
    email: string,
  ): Promise<{ok: boolean; message?: string; error?: string}> {
    return this.authStore.forgotPasswordWithCustomerApi(email);
  }

  resetPasswordWithCustomerApi(newPassword: string): Promise<{ok: boolean; error?: string}> {
    return this.authStore.resetPasswordWithCustomerApi(newPassword);
  }

  async logout(): Promise<void> {
    if (this.customerApi.hasLiveSession()) {
      await this.pushNotifications.removeDeviceToken().catch(() => undefined);
      await this.customerApi.logout().catch(() => undefined);
    }
    this.liveApiSynced.set(false);
    this.authStore.reset();
    this.bookingsStore.reset();
    this.walletStore.reset();
    this.chatStore.reset();
    this.serviceGroups.set([]);
    this.categories.set([]);
    this.subcategories.set([]);
    this.services.set([]);
    this.serviceOperations.set([]);
    this.providers.set([]);
    this.popularSearches.set([]);
    this.minPriceByProductCache.clear();
    this.hydratedProductDetails.clear();
    this.productDetailsInFlight.clear();
    this.catalogueStatus.set('idle');
    this.catalogueError.set(null);
    this.catalogueUsingCache.set(false);
    this.sessionSyncStatus.set('idle');
    this.sessionSyncError.set(null);
    this.persist();
  }

  // Addresses & Profile delegation
  addRecentSearch(term: string): void {
    const clean = term.trim();
    if (!clean) return;
    this.recentSearches.update((list) =>
      [clean, ...list.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6),
    );
    this.persist();
  }

  clearRecentSearches(): void {
    this.recentSearches.set([]);
    this.persist();
  }

  setActiveAddress(addressId: string): void {
    this.authStore.activeAddressId.set(addressId);
    this.bookingsStore.bookingDraft.update((d) => ({...d, addressId}));
    this.persist();
  }

  addAddress(addr: Omit<SavedAddress, 'id'>): SavedAddress {
    return this.authStore.addAddress(addr);
  }

  addAddressWithCustomerApi(
    addr: Omit<SavedAddress, 'id'>,
  ): Promise<{ok: boolean; address: SavedAddress; error?: string}> {
    return this.authStore.addAddressWithCustomerApi(addr);
  }

  updateAddress(updated: SavedAddress): void {
    this.authStore.updateAddress(updated);
  }

  updateAddressWithCustomerApi(updated: SavedAddress): Promise<{ok: boolean; error?: string}> {
    return this.authStore.updateAddressWithCustomerApi(updated);
  }

  deleteAddress(addressId: string): Promise<{ok: boolean; error?: string}> {
    return this.authStore.deleteAddress(addressId);
  }

  setDefaultAddress(addressId: string): Promise<{ok: boolean; error?: string}> {
    return this.authStore.setDefaultAddress(addressId);
  }

  refreshProfile(): Promise<void> {
    return this.authStore.refreshProfile();
  }

  refreshAddresses(): Promise<void> {
    return this.authStore.refreshAddresses((addressId) => {
      this.bookingsStore.bookingDraft.update((d) => ({...d, addressId: d.addressId || addressId}));
    });
  }

  refreshNotifications(): Promise<void> {
    return this.authStore.refreshNotifications();
  }

  markNotificationRead(id: string): Promise<{ok: boolean; error?: string}> {
    return this.authStore.markNotificationRead(id);
  }

  markAllNotificationsRead(): Promise<{ok: boolean; error?: string}> {
    return this.authStore.markAllNotificationsRead();
  }

  updateProfile(patch: Partial<CustomerProfile>): void {
    this.authStore.updateProfile(patch);
  }

  updateProfileWithCustomerApi(patch: Partial<CustomerProfile>): Promise<{ok: boolean; error?: string}> {
    return this.authStore.updateProfileWithCustomerApi(patch);
  }

  // Wallet & Payments delegation
  clearIdempotencyKey(scope: string): void {
    this.walletStore.clearIdempotencyKey(scope);
  }

  recordPendingPayment(
    bookingId: string,
    reference: string,
    status: PendingPaymentTracker['status'] = 'initiated',
  ): void {
    this.walletStore.recordPendingPayment(bookingId, reference, status);
  }

  getPendingPaymentForBooking(bookingId: string): PendingPaymentTracker | undefined {
    return this.walletStore.getPendingPaymentForBooking(bookingId);
  }

  recordPendingWalletTopupRef(reference: string): void {
    this.walletStore.recordPendingWalletTopupRef(reference);
  }

  getPendingWalletTopupRef(): string {
    return this.walletStore.getPendingWalletTopupRef();
  }

  clearPendingWalletTopupRef(): void {
    this.walletStore.clearPendingWalletTopupRef();
  }

  syncWalletFromBackend(): Promise<void> {
    return this.walletStore.syncWalletFromBackend();
  }

  syncPaymentsFromBackend(): Promise<void> {
    return this.walletStore.syncPaymentsFromBackend();
  }

  topUpWallet(amount: number): Promise<{
    ok: boolean;
    error?: string;
    checkoutUrl?: string | null;
    reference?: string | null;
  }> {
    return this.walletStore.topUpWallet(amount);
  }

  initializeBookingPaymentWithKora(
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
    return this.walletStore.initializeBookingPaymentWithKora(bookingId, callbackUrl, forceNew);
  }

  verifyPaymentReference(
    reference: string,
    bookingId?: string,
  ): Promise<{ok: boolean; data?: GETCustomerPaymentsVerifyReferenceResponse; error?: string}> {
    return this.walletStore.verifyPaymentReference(reference, bookingId, (targetBookingId) => {
      void this.refreshBookingFromBackend(targetBookingId);
    });
  }

  processCheckout(bookingId: string): {success: boolean; transaction: TransactionRecord} {
    const booking = this.getBooking(bookingId);
    const total = booking ? (this.getBackendCheckoutTotal(booking) ?? 0) : 0;
    return {
      success: false,
      transaction: this.walletStore.buildBlockedCheckoutTransaction(booking, bookingId, total),
    };
  }

  addPaymentMethod(method: Omit<PaymentMethod, 'id'>): void {
    this.walletStore.addPaymentMethod(method);
  }

  setDefaultPaymentMethod(methodId: string): void {
    this.walletStore.setDefaultPaymentMethod(methodId);
  }

  removePaymentMethod(methodId: string): void {
    this.walletStore.removePaymentMethod(methodId);
  }

  // Bookings & Reviews delegation
  refreshBookings(): Promise<void> {
    return this.bookingsStore.refreshBookings(this.authStore.buildFallbackAddress());
  }

  refreshBookingFromBackend(bookingId: string): Promise<Booking | undefined> {
    return this.bookingsStore.refreshBookingFromBackend(bookingId);
  }

  cancelOrderWithCustomerApi(orderId: string, reason?: string): Promise<{ok: boolean; error?: string}> {
    return this.bookingsStore.cancelOrderWithCustomerApi(orderId, reason);
  }

  openDisputeWithCustomerApi(
    bookingId: string,
    reason: string,
    description: string,
  ): Promise<{ok: boolean; error?: string; dispute?: CustomerDisputeRecord}> {
    return this.bookingsStore.openDisputeWithCustomerApi(
      bookingId,
      reason,
      description,
      (targetBookingId) => {
        void this.refreshBookingFromBackend(targetBookingId);
        void this.refreshNotifications();
      },
    );
  }

  getReviewForBooking(bookingOrId: string | Booking | undefined): ProviderReview | undefined {
    return this.bookingsStore.getReviewForBooking(bookingOrId);
  }

  refreshReviewsFromBackend(): Promise<ProviderReview[]> {
    return this.bookingsStore.refreshReviewsFromBackend(this.profile().fullName);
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
    const review: ProviderReview = {
      id: backendReviewId || `rev-${Date.now()}`,
      bookingId: booking.backendBookingId ?? booking.id,
      backendReviewId,
      authorName: this.profile().fullName,
      rating,
      comment: comment.trim(),
      dateLabel: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      serviceName: booking.serviceName,
      photoUrl,
    };
    this.appendReviewToProvider(review, booking);
    this.bookingsStore.myReviews.update((list) => [
      review,
      ...list.filter((item) => item.bookingId !== review.bookingId),
    ]);
    this.bookingsStore.bookings.update((list) =>
      list.map((b) => (b.id === booking.id ? {...b, reviewed: true} : b)),
    );
    this.persist();
  }

  submitReviewWithCustomerApi(
    bookingId: string,
    rating: number,
    comment: string,
    photoUrl?: string,
  ): Promise<{ok: boolean; error?: string; alreadyReviewed?: boolean}> {
    return this.bookingsStore.submitReviewWithCustomerApi(
      bookingId,
      rating,
      comment,
      this.profile().fullName,
      (review, booking) => this.appendReviewToProvider(review, booking),
      photoUrl,
    );
  }

  private appendReviewToProvider(review: ProviderReview, booking: Booking): void {
    this.providers.update((list) =>
      list.map((p) => {
        if (p.id !== booking.providerId) return p;
        const newCount = p.reviewCount + 1;
        const newRating = Number(((p.rating * p.reviewCount + review.rating) / newCount).toFixed(1));
        return {
          ...p,
          rating: newRating,
          reviewCount: newCount,
          reviews: [review, ...p.reviews],
        };
      }),
    );
  }

  // Catalogue mapping & loading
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
    return !(flagA === false || flagB === false);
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
          // Fall back to comma-separated string parsing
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
      new Set(
        raw
          .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
          .map((k) => k.trim()),
      ),
    );
    return clean.length > 0 ? clean : undefined;
  }

  private mapBackendServiceGroups(rows: CustomerServiceGroupRow[]): ServiceGroup[] {
    return rows
      .filter((grp) => grp && this.isRecordActive(grp.is_active, grp.isActive))
      .map((grp) => {
        const id = String(grp.id ?? grp.$id ?? '').trim();
        const slugOrName = String(grp.slug ?? grp.name ?? id);
        const vis = this.categoryVisuals(slugOrName);
        const imgUrl =
          typeof grp.image_url === 'string' && grp.image_url.trim()
            ? grp.image_url.trim()
            : typeof grp.imageUrl === 'string' && grp.imageUrl.trim()
              ? grp.imageUrl.trim()
              : undefined;
        return {
          id,
          slug: typeof grp.slug === 'string' ? grp.slug : undefined,
          name: String(grp.name ?? 'Service'),
          description: typeof grp.description === 'string' ? grp.description : undefined,
          icon: typeof grp.icon === 'string' && grp.icon.trim() ? grp.icon.trim() : vis.icon,
          image: imgUrl,
          sortOrder:
            typeof grp.sort_order === 'number'
              ? grp.sort_order
              : typeof grp.sortOrder === 'number'
                ? grp.sortOrder
                : undefined,
        };
      })
      .filter((grp) => Boolean(grp.id))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }

  private mapBackendCategories(rows: CustomerCategoryRow[]): ServiceCategory[] {
    return rows
      .filter((cat) => cat && this.isRecordActive(cat.is_active, cat.isActive))
      .map((cat) => {
        const catId = String(cat.id ?? cat.$id ?? '').trim();
        const slugOrName = String(cat.slug ?? cat.name ?? catId);
        const vis = this.categoryVisuals(slugOrName);
        const imgUrl =
          typeof cat.image_url === 'string' && cat.image_url.trim()
            ? cat.image_url.trim()
            : typeof cat.imageUrl === 'string' && cat.imageUrl.trim()
              ? cat.imageUrl.trim()
              : vis.image;
        const serviceGroupId =
          typeof cat.service_group_id === 'string' && cat.service_group_id.trim()
            ? cat.service_group_id.trim()
            : typeof cat.serviceGroupId === 'string' && cat.serviceGroupId.trim()
              ? cat.serviceGroupId.trim()
              : undefined;
        return {
          id: catId,
          serviceGroupId,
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
      .filter((cat) => Boolean(cat.id))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }

  private buildSubcategoriesFromBackend(
    categoryRows: CustomerCategoryRow[],
    mappedProducts: ServiceItem[],
    standaloneSubcategories: CustomerSubcategoryRow[] = [],
  ): ServiceSubcategory[] {
    const byKey = new Map<string, ServiceSubcategory>();

    const upsertSub = (catId: string, sub: CustomerSubcategoryRow) => {
      if (!sub || typeof sub !== 'object') return;
      if (!this.isRecordActive(sub.is_active, sub.isActive)) return;
      const subId = String(sub.id ?? sub.$id ?? '').trim();
      const subName = String(sub.name ?? '').trim();
      if (!subId && !subName) return;
      const resolvedId = subId || subName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const key = `${catId}::${resolvedId}`;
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
        categoryId: catId,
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
    };

    for (const cat of categoryRows) {
      if (!cat || !this.isRecordActive(cat.is_active, cat.isActive)) continue;
      const catId = String(cat.id ?? cat.$id ?? '').trim();
      if (!catId) continue;
      const rawSubs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
      for (const sub of rawSubs) {
        upsertSub(catId, sub);
      }
    }

    for (const sub of standaloneSubcategories) {
      const catId = String(sub.category_id ?? sub.categoryId ?? '').trim();
      if (!catId) continue;
      upsertSub(catId, sub);
    }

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

  private computeOfferingMinPrices(offerings: CustomerServiceOfferingRow[]): Map<string, number> {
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
    void minPriceByProduct;
    const seen = new Set<string>();
    const mapped: ServiceItem[] = [];

    for (let idx = 0; idx < products.length; idx++) {
      const prod = products[idx];
      const prodId = String(prod?.id ?? prod?.$id ?? '').trim();
      if (!prodId || seen.has(prodId)) continue;
      if (!this.isRecordActive(prod.is_active, prod.isActive)) continue;
      seen.add(prodId);

      const catKey = String(prod.category?.slug ?? prod.category?.name ?? prod.name ?? '');
      const vis = this.categoryVisuals(catKey);
      const rawOps = prod.supported_operations ?? prod.supportedOperations;
      const supportedOperations = Array.isArray(rawOps) && rawOps.length > 0 ? rawOps : undefined;
      const imageUrls = this.normalizeImageUrls(prod.image_urls, prod.imageUrls);
      const explicitImg = imageUrls[0];
      const catId = String(prod.category?.id ?? prod.category_id ?? '');
      const subId = prod.subcategory?.id ?? prod.subcategory_id;
      const subName =
        typeof prod.subcategory?.name === 'string' && prod.subcategory.name.trim()
          ? prod.subcategory.name.trim()
          : undefined;
      const serviceGroupId =
        typeof prod.service_group_id === 'string' && prod.service_group_id.trim()
          ? prod.service_group_id.trim()
          : undefined;

      mapped.push({
        id: prodId,
        slug: typeof prod.slug === 'string' ? prod.slug : undefined,
        categoryId: catId,
        serviceGroupId,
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
        backendProductId: prodId,
        backendCategoryId: catId || undefined,
        backendSubcategoryId: subId,
      });
    }

    return mapped.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  }

  private savePublicCatalogueCache(
    categories: ServiceCategory[],
    subcategories: ServiceSubcategory[],
    services: ServiceItem[],
    serviceGroups: ServiceGroup[] = this.serviceGroups(),
    serviceOperations: CustomerServiceOperationRow[] = this.serviceOperations(),
  ): void {
    if (typeof localStorage === 'undefined' || (categories.length === 0 && services.length === 0)) {
      return;
    }
    try {
      const snapshot: PublicCatalogueCacheSnapshot = {
        savedAt: Date.now(),
        serviceGroups,
        categories,
        subcategories,
        services,
        serviceOperations,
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
      if (!allowExpired && Date.now() - parsed.savedAt > CATALOGUE_CACHE_TTL_MS) {
        return null;
      }
      return {
        savedAt: parsed.savedAt,
        serviceGroups: Array.isArray(parsed.serviceGroups) ? parsed.serviceGroups : [],
        categories: parsed.categories,
        subcategories: Array.isArray(parsed.subcategories) ? parsed.subcategories : [],
        services: parsed.services,
        serviceOperations: Array.isArray(parsed.serviceOperations)
          ? parsed.serviceOperations
          : [],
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
    pagination: CataloguePaginationMeta;
  }): Promise<CustomerProductRow[]> {
    const first =
      initialPage1 ?? (await this.customerApi.getCatalogueProducts({page: 1, limit: 100}));
    const allItems = [...(first.items ?? [])];
    const totalPages = first.pagination?.totalPages ?? 1;
    if (totalPages > 1) {
      const pagePromises = [];
      for (let page = 2; page <= Math.min(totalPages, 10); page++) {
        pagePromises.push(this.customerApi.getCatalogueProducts({page, limit: 100}));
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
        if (freshCache.serviceGroups?.length) this.serviceGroups.set(freshCache.serviceGroups);
        this.categories.set(freshCache.categories);
        this.subcategories.set(freshCache.subcategories);
        this.services.set(freshCache.services);
        if (freshCache.serviceOperations?.length) {
          this.serviceOperations.set(freshCache.serviceOperations);
        }
        this.catalogueStatus.set('ready');
        this.catalogueError.set(null);
        this.catalogueUsingCache.set(false);
        return;
      }
    }

    if (!this.customerApi.hasLiveSession()) return;
    if (this.catalogueLoadPromise) return this.catalogueLoadPromise;

    this.catalogueStatus.set('loading');
    this.catalogueError.set(null);

    this.catalogueLoadPromise = (async () => {
      try {
        const [groupsRes, categoriesRes, subcategoriesRes, productsRes, opsRes, servicesRes] =
          await Promise.allSettled([
            this.customerApi.getServiceGroups(),
            this.customerApi.getServiceCategories(),
            this.customerApi.getSubcategories(),
            this.fetchAllProductPages(),
            this.customerApi.getServiceOperations(),
            this.customerApi.discoverServices(),
          ]);

        const minPrices =
          servicesRes.status === 'fulfilled'
            ? this.computeOfferingMinPrices(servicesRes.value)
            : new Map<string, number>();
        this.minPriceByProductCache = minPrices;

        if (groupsRes.status === 'fulfilled') {
          this.serviceGroups.set(this.mapBackendServiceGroups(groupsRes.value));
        }

        if (opsRes.status === 'fulfilled') {
          this.serviceOperations.set(opsRes.value);
        }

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

        if (
          categoriesRes.status === 'fulfilled' ||
          subcategoriesRes.status === 'fulfilled' ||
          productsRes.status === 'fulfilled'
        ) {
          const catRows = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];
          const subRows = subcategoriesRes.status === 'fulfilled' ? subcategoriesRes.value : [];
          const builtSubs =
            catRows.length > 0 || subRows.length > 0
              ? this.buildSubcategoriesFromBackend(catRows, mappedProducts, subRows)
              : this.subcategories();
          if (catRows.length > 0 || subRows.length > 0 || builtSubs.length > 0) {
            this.subcategories.set(builtSubs);
          }
          this.savePublicCatalogueCache(
            mappedCategories,
            this.subcategories(),
            mappedProducts,
            this.serviceGroups(),
            this.serviceOperations(),
          );
          this.catalogueUsingCache.set(false);
        }

        if (servicesRes.status === 'fulfilled') {
          this.applyOfferingsToProviders(servicesRes.value);
        }

        if (categoriesRes.status === 'rejected' && productsRes.status === 'rejected') {
          const fallbackCache = this.loadPublicCatalogueCache(true);
          if (fallbackCache && fallbackCache.services.length > 0) {
            if (fallbackCache.serviceGroups?.length) this.serviceGroups.set(fallbackCache.serviceGroups);
            this.categories.set(fallbackCache.categories);
            this.subcategories.set(fallbackCache.subcategories);
            this.services.set(fallbackCache.services);
            if (fallbackCache.serviceOperations?.length) {
              this.serviceOperations.set(fallbackCache.serviceOperations);
            }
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
          if (fallbackCache.serviceGroups?.length) this.serviceGroups.set(fallbackCache.serviceGroups);
          this.categories.set(fallbackCache.categories);
          this.subcategories.set(fallbackCache.subcategories);
          this.services.set(fallbackCache.services);
          if (fallbackCache.serviceOperations?.length) {
            this.serviceOperations.set(fallbackCache.serviceOperations);
          }
          this.catalogueUsingCache.set(true);
          this.catalogueStatus.set('ready');
          this.catalogueError.set('Showing saved catalogue while offline.');
          return;
        }
        this.catalogueStatus.set('error');
        this.catalogueError.set(formatApiErrorMessage(err, 'Unable to load service catalogue.'));
      } finally {
        this.catalogueLoadPromise = null;
      }
    })();

    return this.catalogueLoadPromise;
  }

  async loadCatalogueProductsPage(options: {
    categoryId?: string;
    subcategoryId?: string;
    serviceGroupId?: string;
    page?: number;
    limit?: number;
  }): Promise<{items: ServiceItem[]; pagination: CataloguePaginationMeta}> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 30;
    const res = await this.customerApi.getCatalogueProducts({
      category_id: options.categoryId || undefined,
      subcategory_id: options.subcategoryId || undefined,
      service_group_id: options.serviceGroupId || undefined,
      page,
      limit,
    });
    const mapped = this.mapBackendProducts(res.items ?? [], this.minPriceByProductCache);
    if (mapped.length > 0) {
      this.services.update((curr) => {
        const byId = new Map(curr.map((item) => [item.id, item]));
        for (const item of mapped) byId.set(item.id, item);
        return Array.from(byId.values());
      });
    }
    return {items: mapped, pagination: res.pagination};
  }

  async loadProductDetails(productId: string): Promise<ServiceItem | undefined> {
    const cleanId = productId.trim();
    if (!cleanId) return undefined;
    if (this.hydratedProductDetails.has(cleanId) || !this.customerApi.hasLiveSession()) {
      return this.getService(cleanId);
    }
    const existingInFlight = this.productDetailsInFlight.get(cleanId);
    if (existingInFlight) return existingInFlight;

    const promise = (async () => {
      try {
        const [detailsRes, variationsRes] = await Promise.allSettled([
          this.customerApi.getProductDetails(cleanId),
          this.customerApi.getProductVariations(cleanId),
        ]);
        const existing = this.getService(cleanId);
        let mappedProduct =
          detailsRes.status === 'fulfilled'
            ? this.mapBackendProducts([detailsRes.value], this.minPriceByProductCache)[0]
            : undefined;
        const variationsRows: CustomerProductVariationRow[] =
          variationsRes.status === 'fulfilled' ? variationsRes.value : [];
        const variationGroupFromEndpoint = buildVariationGroupFromRows(variationsRows);

        if (mappedProduct) {
          if (variationGroupFromEndpoint && !mappedProduct.variationGroup) {
            mappedProduct = {...mappedProduct, variationGroup: variationGroupFromEndpoint};
          }
          this.services.update((curr) => {
            const idx = curr.findIndex((item) => item.id === mappedProduct!.id);
            if (idx >= 0) {
              return curr.map((item, i) => (i === idx ? {...item, ...mappedProduct} : item));
            }
            return [...curr, mappedProduct!];
          });
          this.hydratedProductDetails.add(cleanId);
          return mappedProduct;
        }

        if (existing && variationGroupFromEndpoint && !existing.variationGroup) {
          const updated = {...existing, variationGroup: variationGroupFromEndpoint};
          this.services.update((curr) =>
            curr.map((item) => (item.id === existing.id ? updated : item)),
          );
          this.hydratedProductDetails.add(cleanId);
          return updated;
        }
        return existing;
      } catch {
        return this.getService(cleanId);
      } finally {
        this.productDetailsInFlight.delete(cleanId);
      }
    })();

    this.productDetailsInFlight.set(cleanId, promise);
    return promise;
  }

  async loadServiceOperationsForGroup(
    serviceGroupId: string,
  ): Promise<CustomerServiceOperationRow[]> {
    const cleanId = serviceGroupId.trim();
    if (!cleanId || !this.customerApi.hasLiveSession()) {
      return this.getServiceOperationsForGroup(cleanId);
    }
    const rows = await this.customerApi.getServiceOperations({service_group_id: cleanId});
    if (rows.length > 0) {
      this.serviceOperations.update((curr) => {
        const byId = new Map(curr.map((op) => [op.id, op]));
        for (const row of rows) {
          if (row?.id) byId.set(row.id, row);
        }
        return Array.from(byId.values());
      });
    }
    return rows;
  }

  getServiceOperationsForGroup(serviceGroupId?: string): CustomerServiceOperationRow[] {
    const ops = this.serviceOperations().filter((op) =>
      this.isRecordActive(op.is_active, op.isActive),
    );
    if (!serviceGroupId) return ops;
    return ops.filter(
      (op) =>
        op.service_group_id === serviceGroupId ||
        op.serviceGroupId === serviceGroupId,
    );
  }

  async searchCatalogueProducts(
    categoryId: string,
    rawQuery: string,
    options?: {page?: number; limit?: number},
  ): Promise<ServiceItem[]> {
    const clean = rawQuery.trim();
    const localMatches = this.services().filter(
      (s) => (!categoryId || s.categoryId === categoryId) && matchesCatalogueSearchQuery(s, clean),
    );
    if (!clean || !this.customerApi.hasLiveSession() || this.isOffline()) {
      return localMatches;
    }

    try {
      const res = await this.customerApi.searchCatalogueProducts({
        category_id: categoryId || undefined,
        search: clean,
        page: options?.page ?? 1,
        limit: options?.limit ?? 20,
      });
      const remoteMapped = this.mapBackendProducts(res.items ?? [], this.minPriceByProductCache);
      if (remoteMapped.length > 0) {
        this.services.update((curr) => {
          const byId = new Map(curr.map((item) => [item.id, item]));
          for (const item of remoteMapped) byId.set(item.id, item);
          return Array.from(byId.values());
        });
      }
      const merged = new Map<string, ServiceItem>();
      for (const item of remoteMapped) merged.set(item.id, item);
      for (const item of localMatches) {
        if (!merged.has(item.id)) merged.set(item.id, item);
      }
      return Array.from(merged.values());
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

  private async runSyncCustomerSessionData(): Promise<void> {
    await this.customerApi.initializeSession();
    if (!this.customerApi.hasLiveSession()) {
      this.sessionSyncStatus.set('idle');
      return;
    }

    this.sessionSyncStatus.set('loading');
    this.sessionSyncError.set(null);
    this.authStore.profileStatus.set('loading');
    this.authStore.profileError.set(null);
    this.authStore.addressesStatus.set('loading');
    this.authStore.addressesError.set(null);
    this.bookingsStore.bookingsStatus.set('loading');
    this.bookingsStore.bookingsError.set(null);
    this.authStore.notificationsStatus.set('loading');
    this.authStore.notificationsError.set(null);
    this.catalogueStatus.set('loading');
    this.catalogueError.set(null);

    const [
      meRes,
      profileRes,
      addressesRes,
      groupsRes,
      categoriesRes,
      subcategoriesRes,
      productsRes,
      opsRes,
      servicesRes,
      ordersRes,
      bookingsRes,
      notificationsRes,
      reviewsRes,
    ] = await Promise.allSettled([
      this.customerApi.me(),
      this.customerApi.getProfile(),
      this.customerApi.listAddresses(),
      this.customerApi.getServiceGroups(),
      this.customerApi.getServiceCategories(),
      this.customerApi.getSubcategories(),
      this.customerApi.getCatalogueProducts({page: 1, limit: 100}),
      this.customerApi.getServiceOperations(),
      this.customerApi.discoverServices(),
      this.customerApi.listOrders(),
      this.customerApi.listBookings(),
      this.customerApi.listNotifications(),
      this.customerApi.listReviews(),
    ]);

    if (profileRes.status === 'fulfilled') {
      this.authStore.applyBackendProfile(
        profileRes.value,
        meRes.status === 'fulfilled' ? meRes.value : undefined,
      );
      this.authStore.profileStatus.set('ready');
      this.persist();
    } else if (meRes.status === 'fulfilled') {
      const me = meRes.value;
      const meEmail = typeof me.email === 'string' ? me.email : '';
      if (meEmail) {
        this.authStore.profile.update((curr) => ({
          ...curr,
          email: curr.email || meEmail,
          phone: me.phone || curr.phone,
        }));
        this.persist();
      }
      this.authStore.profileStatus.set('error');
      this.authStore.profileError.set(
        formatApiErrorMessage(profileRes.reason, 'Could not refresh your profile.'),
      );
    } else {
      this.authStore.profileStatus.set('error');
      this.authStore.profileError.set(
        formatApiErrorMessage(profileRes.reason, 'Could not load your profile.'),
      );
    }

    if (addressesRes.status === 'fulfilled') {
      this.authStore.applyBackendAddresses(addressesRes.value, (addressId) => {
        this.bookingsStore.bookingDraft.update((d) => ({
          ...d,
          addressId: d.addressId || addressId,
        }));
      });
      this.authStore.addressesStatus.set('ready');
    } else {
      this.authStore.addressesStatus.set('error');
      this.authStore.addressesError.set(
        formatApiErrorMessage(addressesRes.reason, 'Could not load saved addresses.'),
      );
    }

    if (groupsRes.status === 'fulfilled') {
      this.serviceGroups.set(this.mapBackendServiceGroups(groupsRes.value));
    }

    if (opsRes.status === 'fulfilled') {
      this.serviceOperations.set(opsRes.value);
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

      this.popularSearches.set(
        Array.from(
          new Set([
            ...mappedCategories.slice(0, 3).map((c) => c.name),
            ...mappedServices.slice(0, 4).map((s) => s.name),
          ]),
        ).slice(0, 6),
      );
    }

    if (
      categoriesRes.status === 'fulfilled' ||
      subcategoriesRes.status === 'fulfilled' ||
      productsRes.status === 'fulfilled'
    ) {
      const catRows = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];
      const subRows = subcategoriesRes.status === 'fulfilled' ? subcategoriesRes.value : [];
      const builtSubs =
        catRows.length > 0 || subRows.length > 0
          ? this.buildSubcategoriesFromBackend(catRows, mappedServices, subRows)
          : this.subcategories();
      if (catRows.length > 0 || subRows.length > 0 || builtSubs.length > 0) {
        this.subcategories.set(builtSubs);
      }
      this.savePublicCatalogueCache(
        mappedCategories,
        this.subcategories(),
        mappedServices,
        this.serviceGroups(),
        this.serviceOperations(),
      );
      this.catalogueUsingCache.set(false);
    }

    if (categoriesRes.status === 'rejected' && productsRes.status === 'rejected') {
      const fallbackCache = this.loadPublicCatalogueCache(true);
      if (fallbackCache && fallbackCache.services.length > 0) {
        if (fallbackCache.serviceGroups?.length) this.serviceGroups.set(fallbackCache.serviceGroups);
        this.categories.set(fallbackCache.categories);
        this.subcategories.set(fallbackCache.subcategories);
        this.services.set(fallbackCache.services);
        if (fallbackCache.serviceOperations?.length) {
          this.serviceOperations.set(fallbackCache.serviceOperations);
        }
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

    const fallbackAddr = this.authStore.buildFallbackAddress();

    if (ordersRes.status === 'fulfilled') {
      const liveOrders: ServiceRequest[] = ordersRes.value.map((ord) => ({
        id: ord.id,
        backendOrderId: ord.id,
        reference: String(ord.order_reference ?? ord.id),
        categoryId: String(ord.category?.id ?? ord.category_id ?? ''),
        serviceId: String(ord.items?.[0]?.['product_id'] ?? ''),
        serviceName: String(ord.category?.name ?? 'Service Request'),
        bookingMode: 'book',
        answers: {pickupDelivery: Boolean(ord.requires_pickup ?? false)},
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
        status: this.bookingsStore.mapOrderStatus(ord.status),
      }));
      this.bookingsStore.requests.set(liveOrders);
    }

    if (bookingsRes.status === 'fulfilled') {
      const liveBookings: Booking[] = bookingsRes.value.map((bk) =>
        this.bookingsStore.mapBackendBookingToModel(bk, fallbackAddr),
      );
      this.bookingsStore.bookings.set(liveBookings);
      this.bookingsStore.syncActiveBookingReference(liveBookings);
      this.bookingsStore.bookingsStatus.set('ready');
    } else {
      this.bookingsStore.bookingsStatus.set('error');
      this.bookingsStore.bookingsError.set(
        formatApiErrorMessage(bookingsRes.reason, 'Could not load your bookings.'),
      );
    }

    void this.walletStore.syncWalletFromBackend();

    if (notificationsRes.status === 'fulfilled') {
      this.authStore.applyBackendNotifications(notificationsRes.value);
      this.authStore.notificationsStatus.set('ready');
    } else {
      this.authStore.notificationsStatus.set('error');
      this.authStore.notificationsError.set(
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
      this.bookingsStore.myReviews.set(liveReviews);
      const reviewedBookingIds = new Set(
        liveReviews.map((r) => r.bookingId).filter((id): id is string => Boolean(id)),
      );
      if (reviewedBookingIds.size > 0) {
        this.bookingsStore.bookings.update((list) =>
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
      this.bookingsStore.bookingDraft.update((d) => ({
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

  // Service matching & Draft management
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
      (fallbackService ? this.getCategory(fallbackService.categoryId) : undefined) ??
      allCategories[0];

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
        if (hay.includes(w)) score += 2;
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
    return d.selectedItemsByCategory[categoryId ?? d.categoryId] ?? [];
  }

  private updateCategoryItemsInDraft(
    categoryId: string,
    updater: (items: SelectedOrderItem[]) => SelectedOrderItem[],
  ): void {
    this.bookingsStore.bookingDraft.update((current) => {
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
      if (cleanQty <= 0) return items.filter((i) => !matches(i));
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
      if (cleanQty <= 0) delete nextVariations[optionId];
      else nextVariations[optionId] = cleanQty;

      const totalQty = computeSelectedItemQuantity(
        {quantity: 0, variationQuantities: nextVariations},
        service.variationGroup,
      );
      if (totalQty <= 0) return items.filter((i) => !matches(i));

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
      return existing ? items.map((i) => (matches(i) ? updated : i)) : [...items, updated];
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
    if (params?.recurring) answers['frequency'] = 'Bi-weekly';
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

    this.bookingsStore.bookingDraft.set({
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
    this.bookingsStore.bookingDraft.update((current) => ({...current, ...patch}));
    this.persist();
  }

  // Order creation & Provider Matching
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

  async submitServiceRequestWithMatching(): Promise<ServiceRequest> {
    if (this.orderSubmitPromise) return this.orderSubmitPromise;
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
    const address = this.addresses().find((a) => a.id === draft.addressId) ?? this.activeAddress();

    if (!address) {
      throw new Error('Please add or select a service location before finding providers.');
    }
    if (!this.customerApi.hasLiveSession()) {
      throw new Error('Please sign in to submit a service request.');
    }

    const resolvedCategoryId = primaryService?.backendCategoryId ?? category?.id ?? categoryId;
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
          ? [{productId: singleProductId, quantity: 1, notes: draft.additionalDetails || undefined}]
          : [];
    if (finalItems.length === 0) {
      throw new Error('Please select an available item or service from the catalog first.');
    }

    if (!this.authStore.hasValidCoordinates(address)) {
      throw new Error(
        'Your selected pickup address is missing exact GPS coordinates. Please pin or update it in your saved addresses before finding providers.',
      );
    }

    const todayIso = this.bookingsStore.todayIsoDate();
    if (
      draft.scheduledDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(draft.scheduledDate) &&
      draft.scheduledDate < todayIso
    ) {
      throw new Error('Please choose today or a future date for your booking.');
    }

    const preferredDate =
      draft.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.scheduledDate)
        ? draft.scheduledDate
        : todayIso;
    const preferredTime = this.bookingsStore.to24HourTime(draft.scheduledSlot || '10:00');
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
    if (
      requiresPickup &&
      deliveryAddr &&
      deliveryAddr.id !== address.id &&
      !this.authStore.hasValidCoordinates(deliveryAddr)
    ) {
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

    const serviceName =
      summary.lines.length > 0
        ? summary.lines.length === 1
          ? `${summary.lines[0].quantity} × ${summary.lines[0].item.productName}`
          : `${category?.name ?? 'Laundry'} (${summary.totalItemCount} items)`
        : primaryService?.name ?? category?.name ?? 'Service Request';
    const budget = isItemized ? 0 : draft.budgetAmount ?? 0;
    const bookingMode = draft.bookingMode ?? 'book';
    const isInstant = bookingMode === 'instant';

    const orderPayload: CreateOrderDto = {
      categoryId: resolvedCategoryId,
      subcategoryId: resolvedSubcategoryId,
      items: finalItems,
      addressId: address.backendAddressId,
      formattedAddress:
        address.formattedAddress ?? `${address.street}, ${address.area}, ${address.city}`,
      latitude: address.latitude,
      longitude: address.longitude,
      locationVerificationStatus:
        address.geocodingStatus === 'verified' ? 'pin_verified' : 'geocoded',
      landmark: address.landmark,
      deliveryInstructions: combinedDeliveryInstructions || undefined,
      preferredDate,
      preferredTime,
      requiresPickup,
      requiresReturnDelivery: requiresPickup,
      additionalInstructions: draft.additionalDetails || undefined,
    };

    const createdOrder = await this.customerApi.createOrder(orderPayload);
    const newRequest: ServiceRequest = {
      id: createdOrder.id,
      backendOrderId: createdOrder.id,
      backendStatus: typeof createdOrder.status === 'string' ? createdOrder.status : undefined,
      reference: String(createdOrder.order_reference ?? createdOrder.id),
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
      deliveryAddress: requiresPickup ? deliveryAddr ?? address : undefined,
      deliveryRecipient: draft.deliveryRecipient,
      fulfilmentMode: requiresPickup ? 'pickup_delivery' : 'self_dropoff',
      scheduledDate: draft.scheduledDate,
      scheduledSlot: draft.scheduledSlot,
      flexibleSchedule: draft.flexibleSchedule,
      budgetAmount: budget,
      selectedItems: summary.lines.map((l) => l.item),
      totalItemCount: summary.totalItemCount > 0 ? summary.totalItemCount : undefined,
      estimatedSubtotal: undefined,
      createdAt: 'Just now',
      status: 'open',
    };

    let matchedSpecs: CustomerOrderMatch[] = [];
    let matchStatus: ServiceRequest['matchStatus'] = 'empty';
    let matchError: string | undefined;

    try {
      const matchQuery =
        !isItemized && budget > 0 ? {maxPriceKobo: Math.round(budget * 100 * 1.4)} : undefined;
      const liveMatches = await this.customerApi.getOrderMatches(createdOrder.id, matchQuery);
      matchedSpecs = Array.isArray(liveMatches) ? liveMatches : [];
      matchStatus = matchedSpecs.length > 0 ? 'ready' : 'empty';
      this.upsertProvidersFromMatches(
        matchedSpecs,
        resolvedCategoryId,
        finalItems.map((i) => i.productId),
        primaryService?.image,
      );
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
    this.bookingsStore.requests.update((list) => [newRequest, ...list]);

    const newOffers = this.mapMatchesToOffers(matchedSpecs, newRequest.id, {
      scheduledDate: preferredDate,
      scheduledSlot: isInstant ? 'Priority dispatch' : draft.scheduledSlot,
      isInstant,
      serviceName,
    });
    if (newOffers.length > 0) {
      this.bookingsStore.offers.update((list) => [...newOffers, ...list]);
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
    opts: {
      scheduledDate: string;
      scheduledSlot: string;
      isInstant?: boolean;
      serviceName?: string;
    },
  ): ServiceOffer[] {
    return matches.map((m, index) => {
      const distanceKm =
        typeof m.distanceKm === 'number' && Number.isFinite(m.distanceKm)
          ? Number(m.distanceKm.toFixed(1))
          : undefined;
      const status: ServiceOffer['status'] =
        m.expiresAt && Date.parse(m.expiresAt) <= Date.now() ? 'expired' : 'pending';
      const availabilityText = m.isAvailable ? 'Available' : 'Currently unavailable';
      const msg =
        opts.isInstant && opts.serviceName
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
      this.upsertProvidersFromMatches(
        safeMatches,
        req.categoryId,
        req.serviceId ? [req.serviceId] : [],
      );
      const loadedOffers = this.mapMatchesToOffers(safeMatches, req.id, {
        scheduledDate: req.scheduledDate,
        scheduledSlot: req.scheduledSlot,
        isInstant: req.bookingMode === 'instant',
        serviceName: req.serviceName,
      });
      this.bookingsStore.offers.update((list) => [
        ...loadedOffers,
        ...list.filter((o) => o.requestId !== req.id),
      ]);
      this.bookingsStore.requests.update((list) =>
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
      this.bookingsStore.requests.update((list) =>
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
      this.upsertProvidersFromMatches(
        safeMatches,
        req.categoryId,
        req.serviceId ? [req.serviceId] : [],
      );
      const refreshedOffers = this.mapMatchesToOffers(safeMatches, req.id, {
        scheduledDate: req.scheduledDate,
        scheduledSlot: req.scheduledSlot,
        isInstant: req.bookingMode === 'instant',
        serviceName: req.serviceName,
      });
      this.bookingsStore.offers.update((list) => [
        ...refreshedOffers,
        ...list.filter((o) => o.requestId !== req.id),
      ]);
      this.bookingsStore.requests.update((list) =>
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
      this.bookingsStore.requests.update((list) =>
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
    paymentMethod: 'kora' | 'wallet' = 'kora',
    deliveryAddressId?: string,
  ): Promise<{
    ok: boolean;
    booking?: Booking;
    paymentUrl?: string | null;
    paymentReference?: string | null;
    error?: string;
    errorKind?: 'expired' | 'unavailable' | 'network' | 'rejected';
  }> {
    const offer = this.getOffer(offerId);
    if (!offer) {
      return {ok: false, errorKind: 'rejected', error: 'Offer not found.'};
    }
    const req = this.getRequest(offer.requestId);
    if (!req) {
      return {ok: false, errorKind: 'rejected', error: 'Service request not found.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {
        ok: false,
        errorKind: 'rejected',
        error: 'Please sign in to confirm this booking.',
      };
    }
    if (!req.backendOrderId) {
      return {
        ok: false,
        errorKind: 'rejected',
        error: 'Order reference missing. Please recreate your request and try again.',
      };
    }
    if (this.isOfferExpired(offer)) {
      this.bookingsStore.offers.update((list) =>
        list.map((o) => (o.id === offerId ? {...o, status: 'expired'} : o)),
      );
      this.persist();
      return {
        ok: false,
        errorKind: 'expired',
        error: 'This offer has expired. Please refresh matches to get updated provider offers.',
      };
    }
    if (offer.isAvailable === false) {
      return {
        ok: false,
        errorKind: 'unavailable',
        error: 'This provider is no longer available. Please choose another eligible provider.',
      };
    }
    if (this.walletBusy()) {
      return {
        ok: false,
        errorKind: 'rejected',
        error: 'A booking confirmation is already in progress. Please wait a moment.',
      };
    }

    const scope = `book-order-${req.backendOrderId}-${offer.providerId}-${paymentMethod}`;
    const idempotencyKey = this.walletStore.getOrCreateIdempotencyKey(scope);
    this.walletStore.walletBusy.set(true);
    try {
      const bookRes = await this.customerApi.bookOrder(req.backendOrderId, {
        providerId: offer.providerId,
        paymentMethod,
        idempotencyKey,
        callbackUrl:
          typeof window !== 'undefined'
            ? `${window.location.origin}/bookings`
            : undefined,
      });

      const backendBookingRow = bookRes.booking as CustomerBookingRow | undefined;
      const booking = this.finalizeBookingRecord(offerId, {
        bookingId: backendBookingRow?.id,
        bookingRef:
          typeof backendBookingRow?.['booking_reference'] === 'string'
            ? backendBookingRow['booking_reference']
            : undefined,
        paymentStatus:
          paymentMethod === 'wallet'
            ? this.bookingsStore.mapPaymentStatus(
                String(backendBookingRow?.['payment_status'] ?? 'reserved'),
              )
            : this.bookingsStore.mapPaymentStatus(
                String(backendBookingRow?.['payment_status'] ?? 'pending'),
              ),
        backendBookingRow,
        deliveryRecipient: deliveryRecipient ?? req.deliveryRecipient,
        deliveryAddressId,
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
          error:
            'Booking was created on server but could not be mapped locally. Check My Bookings before retrying.',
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
        this.bookingsStore.offers.update((list) =>
          list.map((o) => (o.id === offerId ? {...o, status: 'expired'} : o)),
        );
        this.persist();
        return {
          ok: false,
          errorKind: 'expired',
          error: 'This offer has expired. Please refresh matches to get updated provider offers.',
        };
      }
      if (
        status === 409 ||
        lowerMsg.includes('unavailable') ||
        lowerMsg.includes('not available')
      ) {
        this.clearIdempotencyKey(scope);
        this.bookingsStore.offers.update((list) =>
          list.map((o) => (o.id === offerId ? {...o, isAvailable: false} : o)),
        );
        this.persist();
        return {
          ok: false,
          errorKind: 'unavailable',
          error:
            'This provider is no longer available. Please refresh matches or pick another provider.',
        };
      }
      if (status === 0 || status === 408 || status === 502 || status === 503 || status === 504) {
        return {
          ok: false,
          errorKind: 'network',
          error:
            'Connection interrupted while confirming your booking. Your request has been kept safe — check My Bookings or retry with the same confirmation.',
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
        error: formatApiErrorMessage(
          err,
          'Unable to confirm order right now. Please check My Bookings before trying again.',
        ),
      };
    } finally {
      this.walletStore.walletBusy.set(false);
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
      deliveryAddressId?: string;
      backendBookingRow?: CustomerBookingRow;
    },
  ): Booking | undefined {
    const offer = this.getOffer(offerId);
    if (!offer) return undefined;
    const req = this.getRequest(offer.requestId);
    if (!req) return undefined;

    this.bookingsStore.offers.update((list) =>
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

    this.bookingsStore.requests.update((list) =>
      list.map((r) => (r.id === req.id ? {...r, status: 'accepted'} : r)),
    );

    const bk = opts?.backendBookingRow;
    const agreedKobo =
      typeof bk?.agreed_price_kobo === 'number' ? bk.agreed_price_kobo : offer.subtotalKobo;
    const platformKobo =
      typeof bk?.platform_fee_kobo === 'number' ? bk.platform_fee_kobo : offer.platformFeeKobo;
    const deliveryKobo =
      typeof bk?.delivery_fee_kobo === 'number' ? bk.delivery_fee_kobo : undefined;
    const pickupKobo = typeof bk?.pickup_fee_kobo === 'number' ? bk.pickup_fee_kobo : undefined;
    const returnKobo = typeof bk?.return_fee_kobo === 'number' ? bk.return_fee_kobo : undefined;
    const totalReservedKobo =
      typeof bk?.total_reserved_kobo === 'number'
        ? bk.total_reserved_kobo
        : offer.estimatedTotalKobo;

    const agreedPrice =
      agreedKobo !== undefined ? Math.round(agreedKobo / 100) : offer.proposedPrice;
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
      branchAddress:
        typeof bk?.branch_address === 'string' ? bk.branch_address : offer.branchAddress,
      branchLatitude:
        typeof bk?.branch_latitude === 'number' && Number.isFinite(bk.branch_latitude)
          ? bk.branch_latitude
          : offer.branchLatitude,
      branchLongitude:
        typeof bk?.branch_longitude === 'number' && Number.isFinite(bk.branch_longitude)
          ? bk.branch_longitude
          : offer.branchLongitude,
      address: req.address,
      deliveryAddress:
        (opts?.deliveryAddressId
          ? this.addresses().find((a) => a.id === opts.deliveryAddressId)
          : undefined) ?? req.deliveryAddress,
      deliveryRecipient: opts?.deliveryRecipient ?? req.deliveryRecipient,
      fulfilmentMode:
        req.fulfilmentMode ?? (pickupDeliveryIncluded ? 'pickup_delivery' : 'self_dropoff'),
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
      status: this.bookingsStore.mapBookingStatus(
        typeof bk?.status === 'string' ? bk.status : 'upcoming',
      ),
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

    this.bookingsStore.bookings.update((list) => [newBooking, ...list]);
    void this.refreshNotifications();
    this.persist();
    return newBooking;
  }

  async captureOrderPayment(bookingId: string): Promise<void> {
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

      this.bookingsStore.bookings.update((list) =>
        list.map((b) =>
          b.id === bookingId || b.backendBookingId === resolvedId
            ? {
                ...b,
                status: backendBookingRow?.status
                  ? this.bookingsStore.mapBookingStatus(String(backendBookingRow.status))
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
        .then(() =>
          Promise.allSettled([
            this.refreshBookingFromBackend(bookingId),
            this.syncWalletFromBackend(),
          ]),
        )
        .catch(() => undefined);
    }

    this.bookingsStore.bookings.update((list) =>
      list.map((b) => (b.id === bookingId ? {...b, status: 'cancelled'} : b)),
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
    this.bookingsStore.bookings.update((list) =>
      list.map((b) => (b.id === bookingId ? {...b, status: 'cancelled'} : b)),
    );
    this.persist();
    return {ok: true};
  }
}
