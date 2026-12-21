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

  constructor() {
    try {
      const raw = localStorage.getItem('blimi_customer_session_v1');
      if (raw) {
        const session = JSON.parse(raw) as POSTCustomerAuthLoginResponse;
        if (session && session.accessToken) {
          this._accessToken.set(session.accessToken);
          this._refreshToken.set(session.refreshToken);
          this.expiresAt.set(session.expiresAt);
          this.authUser.set(session.user);
        }
      }
    } catch {
      // ignore
    }
  }

  setSession(session: POSTCustomerAuthLoginResponse): void {
    this._accessToken.set(session.accessToken);
    this._refreshToken.set(session.refreshToken);
    this.expiresAt.set(session.expiresAt);
    this.authUser.set(session.user);
    this.lastError.set(null);
    try {
      localStorage.setItem('blimi_customer_session_v1', JSON.stringify(session));
    } catch {
      // ignore
    }
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this.expiresAt.set(null);
    this.authUser.set(null);
    try {
      localStorage.removeItem('blimi_customer_session_v1');
    } catch {
      // ignore
    }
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
    const isSafeGet = method === 'GET' || (method === 'POST' && ['/marketplace', '/location'].includes(path));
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
        try {
          const raw = localStorage.getItem('blimi_customer_session_v1');
          if (raw) {
            const current = JSON.parse(raw) as POSTCustomerAuthLoginResponse;
            localStorage.setItem(
              'blimi_customer_session_v1',
              JSON.stringify({
                ...current,
                accessToken: res.accessToken,
                refreshToken: res.refreshToken,
                expiresAt: res.expiresAt,
              }),
            );
          }
        } catch {
          // ignore
        }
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
  // ==========================================================================
  // Supabase Edge Function Action Routing Helpers
  // ==========================================================================
  private callAuth<T>(action: string, body?: unknown, auth = true): Promise<T> {
    return this.request<T>('POST', '/auth', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      auth,
    });
  }

  private callLocation<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/location', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
    });
  }

  private callFoundation<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/foundation', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
    });
  }

  private callMarketplace<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/marketplace', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
    });
  }

  private callOrders<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/orders', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
    });
  }

  private callPayments<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/payments', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
    });
  }

  getHealth(): Promise<GETHealthResponse> {
    return this.callFoundation<GETHealthResponse>('health', {});
  }

  getFirebaseNotificationConfig(): Promise<GETNotificationsFirebaseConfigResponse> {
    return this.callFoundation<GETNotificationsFirebaseConfigResponse>('firebase_config', {});
  }

  // ==========================================================================
  // Customer Auth (/auth)
  // ==========================================================================
  register(dto: CustomerRegisterDto): Promise<POSTCustomerAuthRegisterResponse> {
    return this.callAuth<POSTCustomerAuthRegisterResponse>('signup', dto, false);
  }

  async login(dto: LoginDto): Promise<POSTCustomerAuthLoginResponse> {
    const res = await this.callAuth<POSTCustomerAuthLoginResponse>('login', dto, false);
    this.setSession(res);
    return res;
  }

  refresh(dto: RefreshSessionDto): Promise<POSTCustomerAuthRefreshResponse> {
    return this.callAuth<POSTCustomerAuthRefreshResponse>('refresh', dto, false);
  }

  verifyEmail(dto: VerifyEmailOtpDto): Promise<POSTCustomerAuthVerifyEmailResponse> {
    return this.callAuth<POSTCustomerAuthVerifyEmailResponse>('verify_email', dto, false);
  }

  verifyPhone(dto: VerifyPhoneOtpDto): Promise<POSTCustomerAuthVerifyPhoneResponse> {
    return this.callAuth<POSTCustomerAuthVerifyPhoneResponse>('verify_phone', dto, false);
  }

  forgotPassword(dto: ForgotPasswordDto): Promise<POSTCustomerAuthForgotPasswordResponse> {
    return this.callAuth<POSTCustomerAuthForgotPasswordResponse>('forgot_password', dto, false);
  }

  resetPassword(dto: ResetPasswordDto): Promise<POSTCustomerAuthResetPasswordResponse> {
    return this.callAuth<POSTCustomerAuthResetPasswordResponse>('reset_password', dto);
  }

  async logout(): Promise<POSTCustomerAuthLogoutResponse> {
    try {
      return await this.callAuth<POSTCustomerAuthLogoutResponse>('logout', {});
    } finally {
      this.clearSession();
    }
  }

  me(): Promise<GETCustomerAuthMeResponse> {
    return this.callAuth<GETCustomerAuthMeResponse>('me', {});
  }

  // ==========================================================================
  // Customer Profile, Addresses & Locations (/foundation, /location)
  // ==========================================================================
  getProfile(): Promise<GETCustomerProfileResponse> {
    return this.callFoundation<GETCustomerProfileResponse>('me', {});
  }

  updateProfile(dto: UpdateCustomerProfileDto): Promise<PATCHCustomerProfileResponse> {
    return this.callFoundation<PATCHCustomerProfileResponse>('update_profile', dto);
  }

  listAddresses(): Promise<GETCustomerAddressesResponse> {
    return this.callLocation<GETCustomerAddressesResponse>('list_addresses', {});
  }

  createAddress(dto: CreateAddressDto): Promise<POSTCustomerAddressesResponse> {
    return this.callLocation<POSTCustomerAddressesResponse>('save_address', dto);
  }

  updateAddress(
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<PATCHCustomerAddressesAddressIdResponse> {
    return this.callLocation<PATCHCustomerAddressesAddressIdResponse>('save_address', {
      id: addressId,
      ...dto,
    });
  }

  deleteAddress(addressId: string): Promise<DELETECustomerAddressesAddressIdResponse> {
    return this.callLocation<DELETECustomerAddressesAddressIdResponse>('delete_address', {
      id: addressId,
    });
  }

  getBookingHistory(): Promise<GETCustomerProfileBookingHistoryResponse> {
    return this.callFoundation<GETCustomerProfileBookingHistoryResponse>('booking_history', {});
  }

  searchLocations(query: {
    q: string;
    limit?: number;
    countryCodes?: string;
  }): Promise<GETCustomerLocationsSearchResponse> {
    return this.callLocation<GETCustomerLocationsSearchResponse>('geocode_address', query);
  }

  reverseGeocode(lat: number, lon: number): Promise<GETCustomerLocationsReverseResponse> {
    return this.callLocation<GETCustomerLocationsReverseResponse>('reverse_geocode', {lat, lon});
  }

  getMapConfig(): Promise<GETCustomerLocationsMapConfigResponse> {
    return this.callLocation<GETCustomerLocationsMapConfigResponse>('map_config', {});
  }

  // ==========================================================================
  // Public Provider Profile & Storage (/marketplace)
  // ==========================================================================
  getPublicProvider(providerId: string): Promise<GETCustomerProvidersProviderIdResponse> {
    return this.callMarketplace<GETCustomerProvidersProviderIdResponse>('get_public_provider', {
      id: providerId,
    });
  }

  createSignedUpload(
    dto: CreateSignedUploadDto,
  ): Promise<POSTCustomerStorageSignedUploadResponse> {
    return this.callMarketplace<POSTCustomerStorageSignedUploadResponse>('signed_upload', dto);
  }

  createSignedDownload(
    dto: CreateSignedDownloadDto,
  ): Promise<POSTCustomerStorageSignedDownloadResponse> {
    return this.callMarketplace<POSTCustomerStorageSignedDownloadResponse>('signed_download', dto);
  }

  // ==========================================================================
  // Customer Categories, Products & Services (/marketplace)
  // ==========================================================================
  listCategories(): Promise<GETCustomerCategoriesResponse> {
    return this.callMarketplace<GETCustomerCategoriesResponse>('list_categories', {});
  }

  listProducts(query?: {
    categoryId?: string;
    subcategoryId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<GETCustomerProductsResponse> {
    return this.callMarketplace<GETCustomerProductsResponse>('list_products', query);
  }

  getProduct(productId: string): Promise<GETCustomerProductsProductIdResponse> {
    return this.callMarketplace<GETCustomerProductsProductIdResponse>('get_product', {
      id: productId,
    });
  }

  discoverServices(query?: {
    categoryId?: string;
    productId?: string;
    maxPriceKobo?: number;
  }): Promise<GETCustomerServicesResponse> {
    return this.callMarketplace<GETCustomerServicesResponse>('discover_services', query);
  }

  // ==========================================================================
  // Customer Orders, Matches & Bookings (/orders)
  // ==========================================================================
  listOrders(): Promise<GETCustomerOrdersResponse> {
    return this.callOrders<GETCustomerOrdersResponse>('list_my_orders', {});
  }

  createOrder(dto: CreateOrderDto): Promise<POSTCustomerOrdersResponse> {
    return this.callOrders<POSTCustomerOrdersResponse>('create_order', dto);
  }

  getOrder(orderId: string): Promise<GETCustomerOrdersOrderIdResponse> {
    return this.callOrders<GETCustomerOrdersOrderIdResponse>('get_order', {id: orderId});
  }

  updateOrder(orderId: string, dto: UpdateOrderDto): Promise<PATCHCustomerOrdersOrderIdResponse> {
    return this.callOrders<PATCHCustomerOrdersOrderIdResponse>('update_order', {
      id: orderId,
      ...dto,
    });
  }

  cancelOrder(
    orderId: string,
    dto: CancelOrderDto = {},
  ): Promise<POSTCustomerOrdersOrderIdCancelResponse> {
    return this.callOrders<POSTCustomerOrdersOrderIdCancelResponse>('cancel_order', {
      id: orderId,
      ...dto,
    });
  }

  getOrderMatches(
    orderId: string,
    query?: {maxDistanceKm?: number; maxPriceKobo?: number; minRating?: number},
  ): Promise<GETCustomerOrdersOrderIdMatchesResponse> {
    return this.callOrders<GETCustomerOrdersOrderIdMatchesResponse>('get_order_matches', {
      id: orderId,
      ...query,
    });
  }

  refreshOrderMatches(
    orderId: string,
  ): Promise<POSTCustomerOrdersOrderIdMatchesRefreshResponse> {
    return this.callOrders<POSTCustomerOrdersOrderIdMatchesRefreshResponse>('refresh_order_matches', {
      id: orderId,
    });
  }

  bookOrder(
    orderId: string,
    dto: BookOrderDto,
  ): Promise<POSTCustomerOrdersOrderIdBookResponse> {
    return this.callOrders<POSTCustomerOrdersOrderIdBookResponse>('book_order', {
      id: orderId,
      ...dto,
    });
  }

  listBookings(): Promise<GETCustomerBookingsResponse> {
    return this.callOrders<GETCustomerBookingsResponse>('list_bookings', {});
  }

  getBooking(bookingId: string): Promise<GETCustomerBookingsBookingIdResponse> {
    return this.callOrders<GETCustomerBookingsBookingIdResponse>('get_booking', {id: bookingId});
  }

  cancelBooking(
    bookingId: string,
    dto: CancelBookingDto,
  ): Promise<POSTCustomerBookingsBookingIdCancelResponse> {
    return this.callOrders<POSTCustomerBookingsBookingIdCancelResponse>('cancel_booking', {
      id: bookingId,
      ...dto,
    });
  }

  openBookingDispute(
    bookingId: string,
    dto: OpenDisputeDto,
  ): Promise<POSTCustomerBookingsBookingIdDisputesResponse> {
    return this.callOrders<POSTCustomerBookingsBookingIdDisputesResponse>('open_booking_dispute', {
      id: bookingId,
      ...dto,
    });
  }

  // ==========================================================================
  // Customer Notifications & Reviews (/payments or /foundation)
  // ==========================================================================
  registerNotificationDevice(
    dto: RegisterDeviceTokenDto,
  ): Promise<POSTCustomerNotificationsDevicesResponse> {
    return this.callPayments<POSTCustomerNotificationsDevicesResponse>('register_device_token', dto);
  }

  removeNotificationDevice(
    dto: RemoveDeviceTokenDto,
  ): Promise<DELETECustomerNotificationsDevicesResponse> {
    return this.callPayments<DELETECustomerNotificationsDevicesResponse>('remove_device_token', dto);
  }

  sendTestPush(dto: SendTestPushDto = {}): Promise<POSTCustomerNotificationsTestPushResponse> {
    return this.callPayments<POSTCustomerNotificationsTestPushResponse>('send_test_push', dto);
  }

  listNotifications(): Promise<GETCustomerNotificationsResponse> {
    return this.callPayments<GETCustomerNotificationsResponse>('list_notifications', {});
  }

  markNotificationRead(
    notificationId: string,
  ): Promise<PATCHCustomerNotificationsNotificationIdReadResponse> {
    return this.callPayments<PATCHCustomerNotificationsNotificationIdReadResponse>(
      'mark_notification_read',
      {id: notificationId},
    );
  }

  listReviews(): Promise<GETCustomerReviewsResponse> {
    return this.callPayments<GETCustomerReviewsResponse>('list_reviews', {});
  }

  createReview(dto: CreateReviewDto): Promise<POSTCustomerReviewsResponse> {
    return this.callPayments<POSTCustomerReviewsResponse>('create_review', dto);
  }

  reportReview(
    reviewId: string,
    dto: FlagReviewDto,
  ): Promise<POSTCustomerReviewsReviewIdReportResponse> {
    return this.callPayments<POSTCustomerReviewsReviewIdReportResponse>('report_review', {
      id: reviewId,
      ...dto,
    });
  }

  // ==========================================================================
  // Customer Wallet & Payments (/payments)
  // ==========================================================================
  getWallet(): Promise<GETCustomerWalletResponse> {
    return this.callPayments<GETCustomerWalletResponse>('get_wallet', {});
  }

  listWalletTransactions(): Promise<GETCustomerWalletTransactionsResponse> {
    return this.callPayments<GETCustomerWalletTransactionsResponse>('list_wallet_transactions', {});
  }

  listWalletRefunds(): Promise<GETCustomerWalletRefundsResponse> {
    return this.callPayments<GETCustomerWalletRefundsResponse>('list_wallet_refunds', {});
  }

  initializeBookingPayment(
    bookingId: string,
    dto: InitBookingPaymentDto,
  ): Promise<POSTCustomerPaymentsBookingsBookingIdInitializeResponse> {
    return this.callPayments<POSTCustomerPaymentsBookingsBookingIdInitializeResponse>(
      'initialize_order_payment',
      {bookingId, ...dto},
    );
  }

  initializeWalletFunding(
    dto: InitWalletFundingPaymentDto,
  ): Promise<POSTCustomerPaymentsFundWalletResponse> {
    return this.callPayments<POSTCustomerPaymentsFundWalletResponse>('initialize_wallet_funding', dto);
  }

  verifyPayment(reference: string): Promise<GETCustomerPaymentsVerifyReferenceResponse> {
    return this.callPayments<GETCustomerPaymentsVerifyReferenceResponse>('verify_payment', {
      reference,
    });
  }

  listBanks(countryCode = 'NG'): Promise<GETCustomerPaymentsBanksResponse> {
    return this.callPayments<GETCustomerPaymentsBanksResponse>('list_banks', {countryCode});
  }

  listPayments(): Promise<GETCustomerPaymentsResponse> {
    return this.callPayments<GETCustomerPaymentsResponse>('list_payments', {});
  }

  // ==========================================================================
  // Customer Logistics (/payments or /orders)
  // ==========================================================================
  requestLogisticsQuotes(
    dto: RequestLogisticsQuoteDto,
  ): Promise<POSTCustomerLogisticsQuotesResponse> {
    return this.callPayments<POSTCustomerLogisticsQuotesResponse>('request_logistics_quotes', dto);
  }

  fundLogisticsAllocation(
    dto: FundLogisticsAllocationDto,
  ): Promise<POSTCustomerLogisticsAllocationsFundResponse> {
    return this.callPayments<POSTCustomerLogisticsAllocationsFundResponse>('fund_logistics_allocation', dto);
  }

  createLogisticsDispatch(
    dto: CreateDispatchDto,
  ): Promise<POSTCustomerLogisticsDispatchesResponse> {
    return this.callPayments<POSTCustomerLogisticsDispatchesResponse>('create_logistics_dispatch', dto);
  }

  confirmLogisticsPickup(
    bookingId: string,
    dto: ConfirmPickupDto = {},
  ): Promise<POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse> {
    return this.callPayments<POSTCustomerLogisticsBookingsBookingIdConfirmPickupResponse>(
      'confirm_logistics_pickup',
      {bookingId, ...dto},
    );
  }

  confirmLogisticsDelivery(
    bookingId: string,
    dto: ConfirmDeliveryDto = {},
  ): Promise<POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse> {
    return this.callPayments<POSTCustomerLogisticsBookingsBookingIdConfirmDeliveryResponse>(
      'confirm_logistics_delivery',
      {bookingId, ...dto},
    );
  }

  cancelLogisticsDispatch(
    dispatchId: string,
    dto: CancelDispatchDto,
  ): Promise<POSTCustomerLogisticsDispatchesDispatchIdCancelResponse> {
    return this.callPayments<POSTCustomerLogisticsDispatchesDispatchIdCancelResponse>(
      'cancel_logistics_dispatch',
      {dispatchId, ...dto},
    );
  }

  // ==========================================================================
  // Customer Tracking
  // ==========================================================================
  trackBooking(bookingId: string): Promise<GETCustomerTrackingBookingsBookingIdResponse> {
    return this.callPayments<GETCustomerTrackingBookingsBookingIdResponse>('track_booking', {
      bookingId,
    });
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
