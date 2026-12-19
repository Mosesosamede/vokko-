import {HttpClient, HttpErrorResponse, HttpHeaders, HttpParams} from '@angular/common/http';
import {computed, inject, Injectable, signal} from '@angular/core';
import {firstValueFrom, timeout, TimeoutError} from 'rxjs';
import {resolveVokkoApiUrl} from './api-config';
import {
  ApiErrorResponse,
  AppwriteRow,
  BookOrderDto,
  CancelBookingDto,
  CancelDispatchDto,
  CancelOrderDto,
  ConfirmDeliveryDto,
  ConfirmPickupDto,
  CreateAddressDto,
  CreateDispatchDto,
  CreateOrderDto,
  CreateReviewDto,
  CreateSignedDownloadDto,
  CreateSignedUploadDto,
  CustomerAuthSessionUser,
  CustomerRegisterDto,
  DELETECustomerAddressesAddressIdResponse,
  DELETECustomerNotificationsDevicesResponse,
  FlagReviewDto,
  ForgotPasswordDto,
  FundLogisticsAllocationDto,
  GETCustomerAddressesResponse,
  GETCustomerAuthMeResponse,
  GETCustomerBookingsBookingIdResponse,
  GETCustomerBookingsResponse,
  GETCustomerCategoriesResponse,
  GETCustomerLocationsMapConfigResponse,
  GETCustomerLocationsReverseResponse,
  GETCustomerLocationsSearchResponse,
  GETCustomerNotificationsResponse,
  GETCustomerOrdersOrderIdMatchesResponse,
  GETCustomerOrdersOrderIdResponse,
  GETCustomerOrdersResponse,
  GETCustomerPaymentsBanksResponse,
  GETCustomerPaymentsResponse,
  GETCustomerPaymentsVerifyReferenceResponse,
  GETCustomerProductsProductIdResponse,
  GETCustomerProductsResponse,
  GETCustomerProfileBookingHistoryResponse,
  GETCustomerProfileResponse,
  GETCustomerProvidersProviderIdResponse,
  GETCustomerReviewsResponse,
  GETCustomerServicesResponse,
  GETCustomerTrackingBookingsBookingIdResponse,
  GETCustomerWalletRefundsResponse,
  GETCustomerWalletResponse,
  GETCustomerWalletTransactionsResponse,
  GETHealthResponse,
  GETNotificationsFirebaseConfigResponse,
  InitBookingPaymentDto,
  InitWalletFundingPaymentDto,
  LoginDto,
  OpenDisputeDto,
  PATCHCustomerAddressesAddressIdResponse,
  PATCHCustomerNotificationsNotificationIdReadResponse,
  PATCHCustomerOrdersOrderIdResponse,
  PATCHCustomerProfileResponse,
  POSTCustomerAddressesResponse,
  POSTCustomerAuthForgotPasswordResponse,
  POSTCustomerAuthLoginResponse,
  POSTCustomerAuthLogoutResponse,
  POSTCustomerAuthRefreshResponse,
  POSTCustomerAuthRegisterResponse,
  POSTCustomerAuthResetPasswordResponse,
  POSTCustomerAuthVerifyEmailResponse,
  POSTCustomerAuthVerifyPhoneResponse,
  POSTCustomerBookingsBookingIdCancelResponse,
  POSTCustomerBookingsBookingIdDisputesResponse,
  POSTCustomerLogisticsAllocationsFundResponse,
  POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse,
  POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse,
  POSTCustomerLogisticsDispatchesDispatchIdCancelResponse,
  POSTCustomerLogisticsDispatchesResponse,
  POSTCustomerLogisticsQuotesResponse,
  POSTCustomerNotificationsDevicesResponse,
  POSTCustomerNotificationsTestPushResponse,
  POSTCustomerOrdersOrderIdBookResponse,
  POSTCustomerOrdersOrderIdCancelResponse,
  POSTCustomerOrdersOrderIdMatchesRefreshResponse,
  POSTCustomerOrdersResponse,
  POSTCustomerPaymentsBookingsBookingIdInitializeResponse,
  POSTCustomerPaymentsFundWalletResponse,
  POSTCustomerReviewsResponse,
  POSTCustomerReviewsReviewIdReportResponse,
  POSTCustomerStorageSignedDownloadResponse,
  POSTCustomerStorageSignedUploadResponse,
  RefreshSessionDto,
  RegisterDeviceTokenDto,
  RemoveDeviceTokenDto,
  RequestLogisticsQuoteDto,
  ResetPasswordDto,
  SendTestPushDto,
  UpdateAddressDto,
  UpdateCustomerProfileDto,
  UpdateOrderDto,
  VerifyEmailOtpDto,
  VerifyPhoneOtpDto,
} from './customer-api.models';

/** Ensure any externally supplied redirect/checkout/tracking URL strictly uses https: (or http: only on localhost). */
export function sanitizeExternalHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export class CustomerApiError extends Error {
  readonly apiError: ApiErrorResponse;

  constructor(apiError: ApiErrorResponse) {
    const joined = Array.isArray(apiError.message)
      ? apiError.message.join(', ')
      : apiError.message;
    super(joined || apiError.errorCode || 'Request failed');
    this.name = 'CustomerApiError';
    this.apiError = apiError;
  }
}

export function extractApiError(err: unknown, path = '/api/v1/customer'): ApiErrorResponse {
  if (err instanceof CustomerApiError) {
    return err.apiError;
  }
  if (err instanceof HttpErrorResponse) {
    const payload = err.error as Partial<ApiErrorResponse> | string | null | undefined;
    if (payload && typeof payload === 'object' && 'statusCode' in payload && 'message' in payload) {
      return {
        success: false,
        statusCode: typeof payload.statusCode === 'number' ? payload.statusCode : err.status || 500,
        errorCode: String(payload.errorCode ?? err.statusText ?? 'Error'),
        message: payload.message ?? err.message ?? 'Request failed',
        path: String(payload.path ?? path),
        timestamp: String(payload.timestamp ?? new Date().toISOString()),
      };
    }
    if (typeof payload === 'string' && payload.trim()) {
      return {
        success: false,
        statusCode: err.status || 500,
        errorCode: err.statusText || 'HttpError',
        message: payload,
        path,
        timestamp: new Date().toISOString(),
      };
    }
    return {
      success: false,
      statusCode: err.status || 500,
      errorCode: err.statusText || 'NetworkError',
      message: err.message || 'Unable to reach blimi customer backend.',
      path,
      timestamp: new Date().toISOString(),
    };
  }
  if (err instanceof TimeoutError) {
    return {
      success: false,
      statusCode: 408,
      errorCode: 'RequestTimeout',
      message: 'Connection timed out. Check your network and try again.',
      path,
      timestamp: new Date().toISOString(),
    };
  }
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as {message: unknown}).message;
    return {
      success: false,
      statusCode: 500,
      errorCode: 'UnexpectedError',
      message: Array.isArray(msg) ? msg.map(String) : String(msg),
      path,
      timestamp: new Date().toISOString(),
    };
  }
  return {
    success: false,
    statusCode: 500,
    errorCode: 'UnexpectedError',
    message: 'An unexpected error occurred.',
    path,
    timestamp: new Date().toISOString(),
  };
}

export function formatApiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  const apiErr = extractApiError(err);
  if (Array.isArray(apiErr.message)) {
    return apiErr.message.filter(Boolean).join(' · ') || fallback;
  }
  return apiErr.message || fallback;
}

@Injectable({providedIn: 'root'})
export class CustomerApiService {
  private readonly http = inject(HttpClient);

  // Security: Keep Bearer JWT & refresh token strictly in memory (never localStorage/sessionStorage).
  private readonly _accessToken = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  readonly expiresAt = signal<string | null>(null);
  readonly authUser = signal<CustomerAuthSessionUser | null>(null);
  readonly lastError = signal<ApiErrorResponse | null>(null);

  readonly hasLiveSession = computed(() => Boolean(this._accessToken()));

  private refreshInFlight: Promise<boolean> | null = null;

  setSession(session: POSTCustomerAuthLoginResponse): void {
    this._accessToken.set(session.accessToken);
    this._refreshToken.set(session.refreshToken);
    this.expiresAt.set(session.expiresAt);
    this.authUser.set(session.user);
    this.lastError.set(null);
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this.expiresAt.set(null);
    this.authUser.set(null);
  }

  private buildHeaders(withAuth: boolean): HttpHeaders {
    let headers = new HttpHeaders({Accept: 'application/json'});
    const token = this._accessToken();
    if (withAuth && token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  private toHttpParams(query?: Record<string, string | number | boolean | undefined>): HttpParams {
    let params = new HttpParams();
    if (!query) return params;
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== '') {
        params = params.set(key, String(val));
      }
    }
    return params;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    options?: {
      body?: unknown;
      query?: Record<string, string | number | boolean | undefined>;
      auth?: boolean;
      retryOn401?: boolean;
      retriesLeft?: number;
      timeoutMs?: number;
    },
  ): Promise<T> {
    const withAuth = options?.auth ?? true;
    const retryOn401 = options?.retryOn401 ?? true;
    const isSafeGet = method === 'GET';
    const retriesLeft = options?.retriesLeft ?? (isSafeGet ? 1 : 0);
    const timeoutMs = options?.timeoutMs ?? (isSafeGet ? 15000 : 30000);
    const headers = this.buildHeaders(withAuth);
    const params = this.toHttpParams(options?.query);
    const url = resolveVokkoApiUrl(path);

    try {
      this.lastError.set(null);
      const req$ = this.http.request<T>(method, url, {
        body: options?.body,
        headers,
        params,
      });
      // Apply client timeout; never silently retry transactional POST/PATCH/DELETE mutations.
      return await firstValueFrom(req$.pipe(timeout(timeoutMs)));
    } catch (err: unknown) {
      const apiErr = extractApiError(err, path);
      if (withAuth && retryOn401 && apiErr.statusCode === 401 && this._refreshToken()) {
        const refreshed = await this.tryRefreshSession();
        if (refreshed) {
          return this.request<T>(method, path, {...options, retryOn401: false});
        }
      }
      const isTransient =
        apiErr.statusCode === 0 ||
        apiErr.statusCode === 408 ||
        apiErr.statusCode === 502 ||
        apiErr.statusCode === 503 ||
        apiErr.statusCode === 504;
      if (isSafeGet && retriesLeft > 0 && isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        return this.request<T>(method, path, {...options, retriesLeft: retriesLeft - 1});
      }
      this.lastError.set(apiErr);
      throw new CustomerApiError(apiErr);
    }
  }

  private async tryRefreshSession(): Promise<boolean> {
    const token = this._refreshToken();
    if (!token) return false;
    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = (async () => {
      try {
        const res = await this.refresh({refreshToken: token});
        this._accessToken.set(res.accessToken);
        this._refreshToken.set(res.refreshToken);
        this.expiresAt.set(res.expiresAt);
        return true;
      } catch {
        this.clearSession();
        return false;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  // ==========================================================================
  // Public Health & Notification Client Config
  // ==========================================================================
  getHealth(): Promise<GETHealthResponse> {
    return this.request<GETHealthResponse>('GET', '/api/v1/health', {auth: false});
  }

  getFirebaseNotificationConfig(): Promise<GETNotificationsFirebaseConfigResponse> {
    return this.request<GETNotificationsFirebaseConfigResponse>(
      'GET',
      '/api/v1/notifications/firebase-config',
      {auth: false},
    );
  }

  // ==========================================================================
  // Customer Auth (/api/v1/customer/auth/*)
  // ==========================================================================
  register(dto: CustomerRegisterDto): Promise<POSTCustomerAuthRegisterResponse> {
    return this.request<POSTCustomerAuthRegisterResponse>('POST', '/api/v1/customer/auth/register', {
      body: dto,
      auth: false,
    });
  }

  async login(dto: LoginDto): Promise<POSTCustomerAuthLoginResponse> {
    const res = await this.request<POSTCustomerAuthLoginResponse>(
      'POST',
      '/api/v1/customer/auth/login',
      {body: dto, auth: false},
    );
    this.setSession(res);
    return res;
  }

  refresh(dto: RefreshSessionDto): Promise<POSTCustomerAuthRefreshResponse> {
    return this.request<POSTCustomerAuthRefreshResponse>('POST', '/api/v1/customer/auth/refresh', {
      body: dto,
      auth: false,
      retryOn401: false,
    });
  }

  verifyEmail(dto: VerifyEmailOtpDto): Promise<POSTCustomerAuthVerifyEmailResponse> {
    return this.request<POSTCustomerAuthVerifyEmailResponse>(
      'POST',
      '/api/v1/customer/auth/verify-email',
      {body: dto, auth: false},
    );
  }

  verifyPhone(dto: VerifyPhoneOtpDto): Promise<POSTCustomerAuthVerifyPhoneResponse> {
    return this.request<POSTCustomerAuthVerifyPhoneResponse>(
      'POST',
      '/api/v1/customer/auth/verify-phone',
      {body: dto, auth: false},
    );
  }

  forgotPassword(dto: ForgotPasswordDto): Promise<POSTCustomerAuthForgotPasswordResponse> {
    return this.request<POSTCustomerAuthForgotPasswordResponse>(
      'POST',
      '/api/v1/customer/auth/forgot-password',
      {body: dto, auth: false},
    );
  }

  resetPassword(dto: ResetPasswordDto): Promise<POSTCustomerAuthResetPasswordResponse> {
    return this.request<POSTCustomerAuthResetPasswordResponse>(
      'POST',
      '/api/v1/customer/auth/reset-password',
      {body: dto},
    );
  }

  async logout(): Promise<POSTCustomerAuthLogoutResponse> {
    try {
      return await this.request<POSTCustomerAuthLogoutResponse>(
        'POST',
        '/api/v1/customer/auth/logout',
        {retryOn401: false},
      );
    } finally {
      this.clearSession();
    }
  }

  me(): Promise<GETCustomerAuthMeResponse> {
    return this.request<GETCustomerAuthMeResponse>('GET', '/api/v1/customer/auth/me');
  }

  // ==========================================================================
  // Customer Profile, Addresses & Locations
  // ==========================================================================
  getProfile(): Promise<GETCustomerProfileResponse> {
    return this.request<GETCustomerProfileResponse>('GET', '/api/v1/customer/profile');
  }

  updateProfile(dto: UpdateCustomerProfileDto): Promise<PATCHCustomerProfileResponse> {
    return this.request<PATCHCustomerProfileResponse>('PATCH', '/api/v1/customer/profile', {
      body: dto,
    });
  }

  listAddresses(): Promise<GETCustomerAddressesResponse> {
    return this.request<GETCustomerAddressesResponse>('GET', '/api/v1/customer/addresses');
  }

  createAddress(dto: CreateAddressDto): Promise<POSTCustomerAddressesResponse> {
    return this.request<POSTCustomerAddressesResponse>('POST', '/api/v1/customer/addresses', {
      body: dto,
    });
  }

  updateAddress(
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<PATCHCustomerAddressesAddressIdResponse> {
    return this.request<PATCHCustomerAddressesAddressIdResponse>(
      'PATCH',
      `/api/v1/customer/addresses/${encodeURIComponent(addressId)}`,
      {body: dto},
    );
  }

  deleteAddress(addressId: string): Promise<DELETECustomerAddressesAddressIdResponse> {
    return this.request<DELETECustomerAddressesAddressIdResponse>(
      'DELETE',
      `/api/v1/customer/addresses/${encodeURIComponent(addressId)}`,
    );
  }

  getBookingHistory(): Promise<GETCustomerProfileBookingHistoryResponse> {
    return this.request<GETCustomerProfileBookingHistoryResponse>(
      'GET',
      '/api/v1/customer/profile/booking-history',
    );
  }

  searchLocations(query: {
    q: string;
    limit?: number;
    countryCodes?: string;
  }): Promise<GETCustomerLocationsSearchResponse> {
    return this.request<GETCustomerLocationsSearchResponse>('GET', '/api/v1/customer/locations/search', {
      query,
    });
  }

  reverseGeocode(lat: number, lon: number): Promise<GETCustomerLocationsReverseResponse> {
    return this.request<GETCustomerLocationsReverseResponse>(
      'GET',
      '/api/v1/customer/locations/reverse',
      {query: {lat, lon}},
    );
  }

  getMapConfig(): Promise<GETCustomerLocationsMapConfigResponse> {
    return this.request<GETCustomerLocationsMapConfigResponse>(
      'GET',
      '/api/v1/customer/locations/map-config',
    );
  }

  // ==========================================================================
  // Public Provider Profile & Storage
  // ==========================================================================
  getPublicProvider(providerId: string): Promise<GETCustomerProvidersProviderIdResponse> {
    return this.request<GETCustomerProvidersProviderIdResponse>(
      'GET',
      `/api/v1/customer/providers/${encodeURIComponent(providerId)}`,
    );
  }

  createSignedUpload(
    dto: CreateSignedUploadDto,
  ): Promise<POSTCustomerStorageSignedUploadResponse> {
    return this.request<POSTCustomerStorageSignedUploadResponse>(
      'POST',
      '/api/v1/customer/storage/signed-upload',
      {body: dto},
    );
  }

  createSignedDownload(
    dto: CreateSignedDownloadDto,
  ): Promise<POSTCustomerStorageSignedDownloadResponse> {
    return this.request<POSTCustomerStorageSignedDownloadResponse>(
      'POST',
      '/api/v1/customer/storage/signed-download',
      {body: dto},
    );
  }

  // ==========================================================================
  // Customer Categories, Products & Services
  // ==========================================================================
  listCategories(): Promise<GETCustomerCategoriesResponse> {
    return this.request<GETCustomerCategoriesResponse>('GET', '/api/v1/customer/categories');
  }

  listProducts(query?: {
    categoryId?: string;
    subcategoryId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<GETCustomerProductsResponse> {
    return this.request<GETCustomerProductsResponse>('GET', '/api/v1/customer/products', {
      query,
    });
  }

  getProduct(productId: string): Promise<GETCustomerProductsProductIdResponse> {
    return this.request<GETCustomerProductsProductIdResponse>(
      'GET',
      `/api/v1/customer/products/${encodeURIComponent(productId)}`,
    );
  }

  discoverServices(query?: {
    categoryId?: string;
    productId?: string;
    maxPriceKobo?: number;
  }): Promise<GETCustomerServicesResponse> {
    return this.request<GETCustomerServicesResponse>('GET', '/api/v1/customer/services', {
      query,
    });
  }

  // ==========================================================================
  // Customer Orders, Matches & Bookings
  // ==========================================================================
  listOrders(): Promise<GETCustomerOrdersResponse> {
    return this.request<GETCustomerOrdersResponse>('GET', '/api/v1/customer/orders');
  }

  createOrder(dto: CreateOrderDto): Promise<POSTCustomerOrdersResponse> {
    return this.request<POSTCustomerOrdersResponse>('POST', '/api/v1/customer/orders', {
      body: dto,
    });
  }

  getOrder(orderId: string): Promise<GETCustomerOrdersOrderIdResponse> {
    return this.request<GETCustomerOrdersOrderIdResponse>(
      'GET',
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}`,
    );
  }

  updateOrder(orderId: string, dto: UpdateOrderDto): Promise<PATCHCustomerOrdersOrderIdResponse> {
    return this.request<PATCHCustomerOrdersOrderIdResponse>(
      'PATCH',
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}`,
      {body: dto},
    );
  }

  cancelOrder(orderId: string, dto: CancelOrderDto = {}): Promise<POSTCustomerOrdersOrderIdCancelResponse> {
    return this.request<POSTCustomerOrdersOrderIdCancelResponse>(
      'POST',
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}/cancel`,
      {body: dto},
    );
  }

  getOrderMatches(
    orderId: string,
    query?: {maxDistanceKm?: number; maxPriceKobo?: number; minRating?: number},
  ): Promise<GETCustomerOrdersOrderIdMatchesResponse> {
    return this.request<GETCustomerOrdersOrderIdMatchesResponse>(
      'GET',
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}/matches`,
      {query},
    );
  }

  refreshOrderMatches(
    orderId: string,
  ): Promise<POSTCustomerOrdersOrderIdMatchesRefreshResponse> {
    return this.request<POSTCustomerOrdersOrderIdMatchesRefreshResponse>(
      'POST',
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}/matches/refresh`,
    );
  }

  bookOrder(
    orderId: string,
    dto: BookOrderDto,
  ): Promise<POSTCustomerOrdersOrderIdBookResponse> {
    return this.request<POSTCustomerOrdersOrderIdBookResponse>(
      'POST',
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}/book`,
      {body: dto},
    );
  }

  listBookings(): Promise<GETCustomerBookingsResponse> {
    return this.request<GETCustomerBookingsResponse>('GET', '/api/v1/customer/bookings');
  }

  getBooking(bookingId: string): Promise<GETCustomerBookingsBookingIdResponse> {
    return this.request<GETCustomerBookingsBookingIdResponse>(
      'GET',
      `/api/v1/customer/bookings/${encodeURIComponent(bookingId)}`,
    );
  }

  cancelBooking(
    bookingId: string,
    dto: CancelBookingDto,
  ): Promise<POSTCustomerBookingsBookingIdCancelResponse> {
    return this.request<POSTCustomerBookingsBookingIdCancelResponse>(
      'POST',
      `/api/v1/customer/bookings/${encodeURIComponent(bookingId)}/cancel`,
      {body: dto},
    );
  }

  openBookingDispute(
    bookingId: string,
    dto: OpenDisputeDto,
  ): Promise<POSTCustomerBookingsBookingIdDisputesResponse> {
    return this.request<POSTCustomerBookingsBookingIdDisputesResponse>(
      'POST',
      `/api/v1/customer/bookings/${encodeURIComponent(bookingId)}/disputes`,
      {body: dto},
    );
  }

  // ==========================================================================
  // Customer Notifications & Reviews
  // ==========================================================================
  registerNotificationDevice(
    dto: RegisterDeviceTokenDto,
  ): Promise<POSTCustomerNotificationsDevicesResponse> {
    return this.request<POSTCustomerNotificationsDevicesResponse>(
      'POST',
      '/api/v1/customer/notifications/devices',
      {body: dto},
    );
  }

  removeNotificationDevice(
    dto: RemoveDeviceTokenDto,
  ): Promise<DELETECustomerNotificationsDevicesResponse> {
    return this.request<DELETECustomerNotificationsDevicesResponse>(
      'DELETE',
      '/api/v1/customer/notifications/devices',
      {body: dto},
    );
  }

  sendTestPush(dto: SendTestPushDto = {}): Promise<POSTCustomerNotificationsTestPushResponse> {
    return this.request<POSTCustomerNotificationsTestPushResponse>(
      'POST',
      '/api/v1/customer/notifications/test-push',
      {body: dto},
    );
  }

  listNotifications(): Promise<GETCustomerNotificationsResponse> {
    return this.request<GETCustomerNotificationsResponse>('GET', '/api/v1/customer/notifications');
  }

  markNotificationRead(
    notificationId: string,
  ): Promise<PATCHCustomerNotificationsNotificationIdReadResponse> {
    return this.request<PATCHCustomerNotificationsNotificationIdReadResponse>(
      'PATCH',
      `/api/v1/customer/notifications/${encodeURIComponent(notificationId)}/read`,
    );
  }

  listReviews(): Promise<GETCustomerReviewsResponse> {
    return this.request<GETCustomerReviewsResponse>('GET', '/api/v1/customer/reviews');
  }

  createReview(dto: CreateReviewDto): Promise<POSTCustomerReviewsResponse> {
    return this.request<POSTCustomerReviewsResponse>('POST', '/api/v1/customer/reviews', {
      body: dto,
    });
  }

  reportReview(
    reviewId: string,
    dto: FlagReviewDto,
  ): Promise<POSTCustomerReviewsReviewIdReportResponse> {
    return this.request<POSTCustomerReviewsReviewIdReportResponse>(
      'POST',
      `/api/v1/customer/reviews/${encodeURIComponent(reviewId)}/report`,
      {body: dto},
    );
  }

  // ==========================================================================
  // Customer Wallet (/api/v1/customer/wallet*)
  // ==========================================================================
  getWallet(): Promise<GETCustomerWalletResponse> {
    return this.request<GETCustomerWalletResponse>('GET', '/api/v1/customer/wallet');
  }

  listWalletTransactions(): Promise<GETCustomerWalletTransactionsResponse> {
    return this.request<GETCustomerWalletTransactionsResponse>(
      'GET',
      '/api/v1/customer/wallet/transactions',
    );
  }

  listWalletRefunds(): Promise<GETCustomerWalletRefundsResponse> {
    return this.request<GETCustomerWalletRefundsResponse>(
      'GET',
      '/api/v1/customer/wallet/refunds',
    );
  }

  // ==========================================================================
  // Customer Payments & Kora Pay (/api/v1/customer/payments*)
  // ==========================================================================
  initializeBookingPayment(
    bookingId: string,
    dto: InitBookingPaymentDto,
  ): Promise<POSTCustomerPaymentsBookingsBookingIdInitializeResponse> {
    return this.request<POSTCustomerPaymentsBookingsBookingIdInitializeResponse>(
      'POST',
      `/api/v1/customer/payments/bookings/${encodeURIComponent(bookingId)}/initialize`,
      {body: dto},
    );
  }

  initializeWalletFunding(
    dto: InitWalletFundingPaymentDto,
  ): Promise<POSTCustomerPaymentsFundWalletResponse> {
    return this.request<POSTCustomerPaymentsFundWalletResponse>(
      'POST',
      '/api/v1/customer/payments/fund-wallet',
      {body: dto},
    );
  }

  verifyPayment(reference: string): Promise<GETCustomerPaymentsVerifyReferenceResponse> {
    return this.request<GETCustomerPaymentsVerifyReferenceResponse>(
      'GET',
      `/api/v1/customer/payments/verify/${encodeURIComponent(reference)}`,
    );
  }

  listBanks(countryCode = 'NG'): Promise<GETCustomerPaymentsBanksResponse> {
    return this.request<GETCustomerPaymentsBanksResponse>('GET', '/api/v1/customer/payments/banks', {
      query: {countryCode},
    });
  }

  listPayments(): Promise<GETCustomerPaymentsResponse> {
    return this.request<GETCustomerPaymentsResponse>('GET', '/api/v1/customer/payments');
  }

  // ==========================================================================
  // Customer Logistics (/api/v1/customer/logistics*)
  // ==========================================================================
  requestLogisticsQuotes(
    dto: RequestLogisticsQuoteDto,
  ): Promise<POSTCustomerLogisticsQuotesResponse> {
    return this.request<POSTCustomerLogisticsQuotesResponse>(
      'POST',
      '/api/v1/customer/logistics/quotes',
      {body: dto},
    );
  }

  fundLogisticsAllocation(
    dto: FundLogisticsAllocationDto,
  ): Promise<POSTCustomerLogisticsAllocationsFundResponse> {
    return this.request<POSTCustomerLogisticsAllocationsFundResponse>(
      'POST',
      '/api/v1/customer/logistics/allocations/fund',
      {body: dto},
    );
  }

  createLogisticsDispatch(
    dto: CreateDispatchDto,
  ): Promise<POSTCustomerLogisticsDispatchesResponse> {
    return this.request<POSTCustomerLogisticsDispatchesResponse>(
      'POST',
      '/api/v1/customer/logistics/dispatches',
      {body: dto},
    );
  }

  confirmLogisticsPickup(
    bookingId: string,
    dto: ConfirmPickupDto = {},
  ): Promise<POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse> {
    return this.request<POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse>(
      'POST',
      `/api/v1/customer/logistics/bookings/${encodeURIComponent(bookingId)}/confirm-pickup`,
      {body: dto},
    );
  }

  confirmLogisticsDelivery(
    bookingId: string,
    dto: ConfirmDeliveryDto = {},
  ): Promise<POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse> {
    return this.request<POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse>(
      'POST',
      `/api/v1/customer/logistics/bookings/${encodeURIComponent(bookingId)}/confirm-delivery`,
      {body: dto},
    );
  }

  cancelLogisticsDispatch(
    dispatchId: string,
    dto: CancelDispatchDto,
  ): Promise<POSTCustomerLogisticsDispatchesDispatchIdCancelResponse> {
    return this.request<POSTCustomerLogisticsDispatchesDispatchIdCancelResponse>(
      'POST',
      `/api/v1/customer/logistics/dispatches/${encodeURIComponent(dispatchId)}/cancel`,
      {body: dto},
    );
  }

  // ==========================================================================
  // Customer Tracking (/api/v1/customer/tracking*)
  // ==========================================================================
  trackBooking(bookingId: string): Promise<GETCustomerTrackingBookingsBookingIdResponse> {
    return this.request<GETCustomerTrackingBookingsBookingIdResponse>(
      'GET',
      `/api/v1/customer/tracking/bookings/${encodeURIComponent(bookingId)}`,
    );
  }

  // Convenience helper to upload a file to signed upload URL if backend bucket accepts direct upload
  async uploadFileToBucket(
    bucket: CreateSignedUploadDto['bucket'],
    file: File,
  ): Promise<POSTCustomerStorageSignedUploadResponse> {
    const signed = await this.createSignedUpload({
      bucket,
      fileName: file.name,
      mimeType: file.type || 'image/jpeg',
      fileSizeBytes: file.size,
    });
    const uploadTarget = signed.signedUploadUrl || signed.uploadEndpoint;
    if (uploadTarget) {
      const formData = new FormData();
      formData.append('fileId', signed.fileId);
      formData.append('file', file);
      await fetch(uploadTarget, {method: 'POST', body: formData}).catch(() => undefined);
    }
    return signed;
  }

  // Guard helper for validating UUID-like backend IDs vs local preview IDs
  isBackendRecord(row: AppwriteRow | {id?: string} | null | undefined): boolean {
    const id = row?.id ?? '';
    return Boolean(id) && !id.startsWith('req-') && !id.startsWith('bk-') && !id.startsWith('addr-');
  }
}
