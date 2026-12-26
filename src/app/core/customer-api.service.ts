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
  GeocodedLocationResult,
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
  UserRole,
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

function normalizeNominatimResult(raw: unknown): GeocodedLocationResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const address = item['address'] && typeof item['address'] === 'object'
    ? item['address'] as Record<string, unknown>
    : {};
  const latitude = Number(item['lat']);
  const longitude = Number(item['lon']);
  const formattedAddress = String(item['display_name'] ?? '').trim();
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !formattedAddress) return null;
  const street = [address['house_number'], address['road']]
    .filter((part) => typeof part === 'string' && part.trim())
    .map(String)
    .join(' ') || null;
  const city = String(address['city'] ?? address['town'] ?? address['village'] ?? address['municipality'] ?? '').trim() || null;
  return {
    formattedAddress,
    street,
    city,
    state: String(address['state'] ?? '').trim() || null,
    country: String(address['country'] ?? 'Nigeria'),
    postalCode: String(address['postcode'] ?? '').trim() || null,
    latitude,
    longitude,
    placeId: String(item['place_id'] ?? item['osm_id'] ?? `${latitude},${longitude}`),
    source: 'nominatim',
  };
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

export function cleanSupabaseErrorMessage(rawMsg: string, status = 400): string {
  const lower = rawMsg.toLowerCase().trim();
  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid credentials') ||
    lower.includes('invalid_grant') ||
    lower.includes('wrong password')
  ) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('user already exists') ||
    lower.includes('already registered') ||
    lower.includes('email already in use')
  ) {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (lower.includes('email not confirmed') || lower.includes('unconfirmed email')) {
    return 'Your email address has not been confirmed yet. Please verify your email or check your inbox.';
  }
  if (lower.includes('password should be at least') || lower.includes('weak_password')) {
    return 'Password is too weak. Please choose a password with at least 6 characters.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || status === 429) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('network') || status === 0) {
    return 'Unable to connect to the authentication server. Please check your internet connection.';
  }
  if (
    lower.includes('jwt') ||
    lower.includes('token is expired') ||
    lower.includes('session expired') ||
    status === 401
  ) {
    return 'Your session has expired. Please sign in again.';
  }
  if (lower.includes('http failure response for')) {
    if (status === 400) return 'Invalid request. Please check the information entered and try again.';
    if (status === 401) return 'Invalid email or password. Please try again.';
    if (status === 403) return 'Access denied. You do not have permission for this request.';
    if (status === 404) return 'The requested resource was not found.';
    if (status >= 500) return 'Authentication service is temporarily unavailable. Please try again later.';
    return 'Request failed. Please try again.';
  }
  return rawMsg;
}

export function extractApiError(err: unknown, path = '/api/v1/customer'): ApiErrorResponse {
  if (err instanceof CustomerApiError) {
    return err.apiError;
  }
  if (err instanceof HttpErrorResponse) {
    let payload = err.error as unknown;
    if (typeof payload === 'string' && payload.trim().startsWith('{')) {
      try {
        payload = JSON.parse(payload);
      } catch {
        // retain string
      }
    }

    let extractedMessage: string | string[] | null = null;
    let extractedCode: string | null = null;

    if (payload && typeof payload === 'object') {
      const obj = payload as Record<string, unknown>;
      if (obj['message']) {
        extractedMessage = obj['message'] as string | string[];
      } else if (obj['error']) {
        if (typeof obj['error'] === 'string') {
          extractedMessage = obj['error'];
        } else if (
          typeof obj['error'] === 'object' &&
          obj['error'] !== null &&
          'message' in (obj['error'] as object)
        ) {
          extractedMessage = String((obj['error'] as {message: unknown}).message);
        }
      } else if (obj['msg']) {
        extractedMessage = String(obj['msg']);
      } else if (obj['error_description']) {
        extractedMessage = String(obj['error_description']);
      } else if (obj['details']) {
        extractedMessage = String(obj['details']);
      }

      if (obj['errorCode'] || obj['code']) {
        extractedCode = String(obj['errorCode'] ?? obj['code']);
      }
    } else if (typeof payload === 'string' && payload.trim()) {
      extractedMessage = payload.trim();
    }

    const rawMessage = Array.isArray(extractedMessage)
      ? extractedMessage.map(String).join(' · ')
      : extractedMessage || err.message || 'Request failed';

    const friendlyMessage = cleanSupabaseErrorMessage(rawMessage, err.status);

    return {
      success: false,
      statusCode: err.status || 500,
      errorCode: extractedCode ?? err.statusText ?? 'HttpError',
      message: friendlyMessage,
      path: String(path),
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
    const raw = Array.isArray(msg) ? msg.map(String).join(' · ') : String(msg);
    return {
      success: false,
      statusCode: 500,
      errorCode: 'UnexpectedError',
      message: cleanSupabaseErrorMessage(raw, 500),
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

  // Persist only the Supabase Auth session pair so refresh/reopen can restore the session. Never persist passwords, service-role keys or payment credentials.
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
    let headers = new HttpHeaders({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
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
      retrySafe?: boolean;
      retriesLeft?: number;
      timeoutMs?: number;
    },
  ): Promise<T> {
    const withAuth = options?.auth ?? true;
    const retryOn401 = options?.retryOn401 ?? true;
    const isSafeGet = method === 'GET' || options?.retrySafe === true;
    const retriesLeft = options?.retriesLeft ?? (isSafeGet ? 2 : 0);
    const timeoutMs = options?.timeoutMs ?? (isSafeGet ? 20000 : 45000);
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
      const res = await firstValueFrom(req$.pipe(timeout(timeoutMs)));
      if (res && typeof res === 'object' && 'success' in res && (res as {success: unknown}).success === false) {
        const resObj = res as Record<string, unknown>;
        const rawErrMsg =
          resObj['error'] && typeof resObj['error'] === 'object' && 'message' in (resObj['error'] as object)
            ? String((resObj['error'] as {message: unknown}).message)
            : String(resObj['error'] ?? resObj['message'] ?? 'Request failed');
        const apiErr: ApiErrorResponse = {
          success: false,
          statusCode: typeof resObj['statusCode'] === 'number' ? resObj['statusCode'] : 400,
          errorCode: String(resObj['errorCode'] ?? resObj['code'] ?? 'BackendError'),
          message: cleanSupabaseErrorMessage(rawErrMsg, 400),
          path,
          timestamp: new Date().toISOString(),
        };
        this.lastError.set(apiErr);
        throw new CustomerApiError(apiErr);
      }
      return res;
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
        await new Promise((resolve) => setTimeout(resolve, retriesLeft >= 2 ? 500 : 1000));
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
      retrySafe: ['get_current_location', 'list_addresses', 'geocode_address'].includes(action),
    });
  }

  private callFoundation<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/foundation', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      retrySafe: ['me', 'health', 'firebase_config', 'booking_history'].includes(action),
    });
  }

  private callMarketplace<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/marketplace', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      retrySafe: ['list_categories', 'list_products', 'get_product', 'discover_services', 'get_public_provider'].includes(action),
    });
  }

  private callOrders<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/orders', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      retrySafe: ['list_my_orders', 'get_order', 'get_order_matches', 'list_bookings', 'get_booking'].includes(action),
    });
  }

  private callPayments<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/payments', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      retrySafe: ['get_wallet', 'list_wallet_transactions', 'list_wallet_refunds', 'list_notifications', 'list_reviews', 'list_banks', 'list_payments', 'track_booking'].includes(action),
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
  private mapAuthSessionResponse(raw: unknown): POSTCustomerAuthLoginResponse {
    if (!raw || typeof raw !== 'object') {
      throw new CustomerApiError({
        success: false,
        statusCode: 500,
        errorCode: 'InvalidResponse',
        message: 'Invalid response received from authentication server.',
        path: '/auth',
        timestamp: new Date().toISOString(),
      });
    }

    const resObj = raw as Record<string, unknown>;
    if (resObj['success'] === false) {
      const msg =
        resObj['error'] && typeof resObj['error'] === 'object' && 'message' in (resObj['error'] as object)
          ? String((resObj['error'] as {message: unknown}).message)
          : String(resObj['error'] ?? resObj['message'] ?? 'Authentication failed');
      throw new CustomerApiError({
        success: false,
        statusCode: 400,
        errorCode: 'AuthError',
        message: cleanSupabaseErrorMessage(msg, 400),
        path: '/auth',
        timestamp: new Date().toISOString(),
      });
    }

    const data =
      resObj['data'] && typeof resObj['data'] === 'object'
        ? (resObj['data'] as Record<string, unknown>)
        : resObj;

    const sessionObj =
      data['session'] && typeof data['session'] === 'object'
        ? (data['session'] as Record<string, unknown>)
        : resObj['session'] && typeof resObj['session'] === 'object'
          ? (resObj['session'] as Record<string, unknown>)
          : undefined;

    const accessToken = String(
      data['access_token'] ??
        data['accessToken'] ??
        sessionObj?.['access_token'] ??
        resObj['access_token'] ??
        resObj['accessToken'] ??
        '',
    );

    const refreshToken = String(
      data['refresh_token'] ??
        data['refreshToken'] ??
        sessionObj?.['refresh_token'] ??
        resObj['refresh_token'] ??
        resObj['refreshToken'] ??
        '',
    );

    let expiresAt = '';
    const expiresIn = Number(
      data['expires_in'] ??
        data['expiresIn'] ??
        sessionObj?.['expires_in'] ??
        resObj['expires_in'] ??
        resObj['expiresIn'] ??
        0,
    );

    const rawExpiresAt =
      data['expires_at'] ??
      data['expiresAt'] ??
      sessionObj?.['expires_at'] ??
      resObj['expires_at'] ??
      resObj['expiresAt'];

    if (rawExpiresAt) {
      if (typeof rawExpiresAt === 'number') {
        const ms = rawExpiresAt > 10_000_000_000 ? rawExpiresAt : rawExpiresAt * 1000;
        expiresAt = new Date(ms).toISOString();
      } else {
        expiresAt = String(rawExpiresAt);
      }
    } else if (expiresIn > 0) {
      expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    } else {
      expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();
    }

    const rawUser =
      (data['user'] && typeof data['user'] === 'object'
        ? (data['user'] as Record<string, unknown>)
        : sessionObj?.['user'] && typeof sessionObj['user'] === 'object'
          ? (sessionObj['user'] as Record<string, unknown>)
          : resObj['user'] && typeof resObj['user'] === 'object'
            ? (resObj['user'] as Record<string, unknown>)
            : {}) as Record<string, unknown>;

    const metadata =
      rawUser['user_metadata'] && typeof rawUser['user_metadata'] === 'object'
        ? (rawUser['user_metadata'] as Record<string, unknown>)
        : {};

    const firstName = String(
      metadata['first_name'] ??
        metadata['firstName'] ??
        rawUser['first_name'] ??
        rawUser['firstName'] ??
        data['first_name'] ??
        resObj['first_name'] ??
        '',
    ).trim();

    const lastName = String(
      metadata['last_name'] ??
        metadata['lastName'] ??
        rawUser['last_name'] ??
        rawUser['lastName'] ??
        data['last_name'] ??
        resObj['last_name'] ??
        '',
    ).trim();

    const displayName = String(
      metadata['display_name'] ??
        metadata['displayName'] ??
        rawUser['display_name'] ??
        rawUser['displayName'] ??
        data['display_name'] ??
        resObj['display_name'] ??
        '',
    ).trim();

    const rawFullName = String(
      metadata['full_name'] ??
        metadata['fullName'] ??
        rawUser['full_name'] ??
        rawUser['fullName'] ??
        data['full_name'] ??
        resObj['full_name'] ??
        '',
    ).trim();

    const fullName =
      rawFullName ||
      displayName ||
      [firstName, lastName].filter(Boolean).join(' ') ||
      '';

    const rawPhone = String(
      rawUser['phone'] ??
        metadata['phone'] ??
        metadata['phone_number'] ??
        rawUser['phone_number'] ??
        data['phone'] ??
        resObj['phone'] ??
        '',
    ).trim();

    const user: CustomerAuthSessionUser = {
      id: String(rawUser['id'] ?? ''),
      email: rawUser['email'] ?? metadata['email'] ?? '',
      role: (rawUser['role'] ?? metadata['role'] ?? 'customer') as UserRole,
      accountStatus: rawUser['account_status'] ?? rawUser['status'] ?? 'active',
      emailVerified: Boolean(
        rawUser['email_confirmed_at'] ??
          rawUser['email_verified'] ??
          rawUser['emailVerified'] ??
          metadata['email_verified'] ??
          false,
      ),
      phoneVerified: Boolean(
        rawUser['phone_confirmed_at'] ??
          rawUser['phone_verified'] ??
          rawUser['phoneVerified'] ??
          false,
      ),
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      displayName: displayName || undefined,
      fullName: fullName || undefined,
      full_name: fullName || undefined,
      phone: rawPhone || undefined,
    };

    return {
      accessToken,
      refreshToken,
      expiresAt,
      user,
    };
  }

  async register(dto: CustomerRegisterDto): Promise<POSTCustomerAuthRegisterResponse> {
    const firstName = dto.first_name.trim();
    const lastName = dto.last_name.trim();

    const payload: Record<string, unknown> = {
      email: dto.email.trim(),
      password: dto.password,
      first_name: firstName,
      last_name: lastName,
    };
    if (dto.display_name && dto.display_name.trim()) {
      payload['display_name'] = dto.display_name.trim();
    }
    if (dto.phone && dto.phone.trim()) {
      payload['phone'] = dto.phone.trim();
    }

    const raw = await this.callAuth<unknown>('signup', payload, false);
    if (!raw || typeof raw !== 'object') {
      throw new CustomerApiError({
        success: false,
        statusCode: 500,
        errorCode: 'InvalidResponse',
        message: 'Invalid response from registration server.',
        path: '/auth',
        timestamp: new Date().toISOString(),
      });
    }

    const resObj = raw as Record<string, unknown>;
    const data =
      resObj['data'] && typeof resObj['data'] === 'object'
        ? (resObj['data'] as Record<string, unknown>)
        : resObj;

    const rawUser =
      (data['user'] && typeof data['user'] === 'object'
        ? (data['user'] as Record<string, unknown>)
        : resObj['user'] && typeof resObj['user'] === 'object'
          ? (resObj['user'] as Record<string, unknown>)
          : {}) as Record<string, unknown>;

    // If registration immediately returns a session token (auto-login enabled)
    const hasToken = Boolean(
      data['access_token'] ?? data['accessToken'] ?? resObj['access_token'] ?? resObj['accessToken'],
    );
    if (hasToken) {
      try {
        const session = this.mapAuthSessionResponse(raw);
        if (session.accessToken) {
          this.setSession(session);
        }
      } catch {
        // Non-fatal if session mapping fails on signup
      }
    }

    const emailConfirmed = Boolean(
      rawUser['email_confirmed_at'] ??
        rawUser['email_verified'] ??
        data['email_confirmed'] ??
        data['emailVerified'] ??
        false,
    );
    const emailVerificationRequired = Boolean(
      data['email_verification_required'] ??
        data['emailVerificationRequired'] ??
        resObj['email_verification_required'] ??
        resObj['emailVerificationRequired'] ??
        (rawUser['confirmation_sent_at'] && !emailConfirmed),
    );

    return {
      userId: String(rawUser['id'] ?? data['userId'] ?? data['id'] ?? resObj['userId'] ?? ''),
      email: String(rawUser['email'] ?? data['email'] ?? resObj['email'] ?? dto.email),
      role: (rawUser['role'] ?? data['role'] ?? resObj['role'] ?? 'customer') as UserRole,
      emailVerificationRequired,
    };
  }

  async login(dto: LoginDto): Promise<POSTCustomerAuthLoginResponse> {
    const raw = await this.callAuth<unknown>(
      'login',
      {
        action: 'login',
        email: dto.email.trim(),
        password: dto.password,
      },
      false,
    );
    const session = this.mapAuthSessionResponse(raw);
    this.setSession(session);
    return session;
  }

  async refresh(dto: RefreshSessionDto): Promise<POSTCustomerAuthRefreshResponse> {
    const raw = await this.callAuth<unknown>(
      'refresh',
      {
        action: 'refresh',
        refresh_token: dto.refreshToken,
        refreshToken: dto.refreshToken,
      },
      false,
    );
    const session = this.mapAuthSessionResponse(raw);
    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken || dto.refreshToken,
      expiresAt: session.expiresAt,
    };
  }

  verifyEmail(dto: VerifyEmailOtpDto): Promise<POSTCustomerAuthVerifyEmailResponse> {
    return this.callAuth<POSTCustomerAuthVerifyEmailResponse>('verify_email', dto, false);
  }

  verifyPhone(dto: VerifyPhoneOtpDto): Promise<POSTCustomerAuthVerifyPhoneResponse> {
    return this.callAuth<POSTCustomerAuthVerifyPhoneResponse>('verify_phone', dto, false);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<POSTCustomerAuthForgotPasswordResponse> {
    const raw = await this.callAuth<unknown>(
      'forgot_password',
      {
        action: 'forgot_password',
        email: dto.email.trim(),
        ...(dto.redirectTo ? {redirectTo: dto.redirectTo, redirect_to: dto.redirectTo} : {}),
      },
      false,
    );
    const resObj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const data =
      resObj['data'] && typeof resObj['data'] === 'object'
        ? (resObj['data'] as Record<string, unknown>)
        : resObj;
    const defaultMsg = 'Password reset instructions have been sent to your email.';
    const message = String(data['message'] ?? resObj['message'] ?? defaultMsg);
    return {
      sent: Boolean(data['sent'] ?? resObj['sent'] ?? true),
      message,
    };
  }

  resetPassword(dto: ResetPasswordDto): Promise<POSTCustomerAuthResetPasswordResponse> {
    return this.callAuth<POSTCustomerAuthResetPasswordResponse>('update_password', {password: dto.newPassword}, true);
  }

  async logout(): Promise<POSTCustomerAuthLogoutResponse> {
    const accessToken = this._accessToken();
    const refreshToken = this._refreshToken();

    // End the local session immediately so route guards cannot reopen protected screens
    // while the best-effort server-side revocation request is in flight.
    this.clearSession();
    if (!accessToken && !refreshToken) return {loggedOut: true};

    const headers = new HttpHeaders({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(accessToken ? {Authorization: `Bearer ${accessToken}`} : {}),
    });
    try {
      await firstValueFrom(
        this.http.post<unknown>(
          resolveVokkoApiUrl('/auth'),
          {action: 'logout', ...(refreshToken ? {refresh_token: refreshToken} : {})},
          {headers},
        ).pipe(timeout(8000)),
      );
    } catch {
      // Local logout remains complete even when the device is offline.
      this.lastError.set('Signed out on this device. Server-side revocation could not be confirmed.');
    }
    return {loggedOut: true};
  }

  async me(): Promise<GETCustomerAuthMeResponse> {
    const raw = await this.callAuth<unknown>('me', {}, true);
    if (raw && typeof raw === 'object') {
      const resObj = raw as Record<string, unknown>;
      const data =
        resObj['data'] && typeof resObj['data'] === 'object'
          ? (resObj['data'] as Record<string, unknown>)
          : resObj;
      return {
        id: String(data['id'] ?? ''),
        email: data['email'] ?? '',
        phone: (data['phone'] as string | null) ?? null,
        role: (data['role'] as UserRole) ?? 'customer',
        account_status: data['account_status'] ?? data['accountStatus'] ?? 'active',
        email_verified: Boolean(
          data['email_confirmed_at'] ??
            data['email_verified'] ??
            data['emailVerified'] ??
            false,
        ),
        phone_verified: Boolean(
          data['phone_confirmed_at'] ??
            data['phone_verified'] ??
            data['phoneVerified'] ??
            false,
        ),
        last_login_at:
          (data['last_login_at'] as string | null) ??
          (data['last_sign_in_at'] as string | null) ??
          null,
        created_at: String(data['created_at'] ?? new Date().toISOString()),
      };
    }
    return raw as GETCustomerAuthMeResponse;
  }

  // ==========================================================================
  // Customer Profile, Addresses & Locations (/foundation, /location)
  // ==========================================================================
  async getProfile(): Promise<GETCustomerProfileResponse> {
    const raw = await this.callFoundation<unknown>('me', {});
    const resObj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const data =
      resObj['data'] && typeof resObj['data'] === 'object'
        ? (resObj['data'] as Record<string, unknown>)
        : resObj['profile'] && typeof resObj['profile'] === 'object'
          ? (resObj['profile'] as Record<string, unknown>)
          : resObj;
    return data as GETCustomerProfileResponse;
  }

  async updateProfile(dto: UpdateCustomerProfileDto): Promise<PATCHCustomerProfileResponse> {
    const raw = await this.callFoundation<unknown>('update_profile', dto);
    const resObj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const data =
      resObj['data'] && typeof resObj['data'] === 'object'
        ? (resObj['data'] as Record<string, unknown>)
        : resObj['profile'] && typeof resObj['profile'] === 'object'
          ? (resObj['profile'] as Record<string, unknown>)
          : resObj;
    return data as PATCHCustomerProfileResponse;
  }

  async listAddresses(): Promise<GETCustomerAddressesResponse> {
    const raw = await this.callLocation<unknown>('list_addresses', {});
    const payload = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    const rows = Array.isArray(payload['addresses']) ? payload['addresses'] : [];
    return rows as GETCustomerAddressesResponse;
  }

  async createAddress(dto: CreateAddressDto): Promise<POSTCustomerAddressesResponse> {
    const raw = await this.callLocation<unknown>('save_address', {
      label: dto.label,
      address_line: dto.formattedAddress || [dto.street, dto.city].filter(Boolean).join(', '),
      city: dto.city,
      state: dto.state,
      country: dto.country ?? 'Nigeria',
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      landmark: dto.landmark ?? dto.deliveryInstructions,
      recipient_name: dto.recipientName,
      recipient_phone: dto.recipientPhone,
      is_default: dto.isDefault === true,
    });
    const payload = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    return (payload['address'] ?? raw) as POSTCustomerAddressesResponse;
  }

  async updateAddress(
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<PATCHCustomerAddressesAddressIdResponse> {
    const body: Record<string, unknown> = {address_id: addressId};
    if (dto.label !== undefined) body['label'] = dto.label;
    if (dto.formattedAddress !== undefined || dto.street !== undefined) {
      body['address_line'] = dto.formattedAddress ?? [dto.street, dto.city].filter(Boolean).join(', ');
    }
    for (const [source, target] of [
      ['city', 'city'], ['state', 'state'], ['country', 'country'],
      ['latitude', 'latitude'], ['longitude', 'longitude'], ['isDefault', 'is_default'],
    ] as const) {
      if (dto[source] !== undefined) body[target] = dto[source];
    }
    const landmark = dto.landmark ?? dto.deliveryInstructions;
    if (landmark !== undefined) body['landmark'] = landmark;
    const raw = await this.callLocation<unknown>('update_address', body);
    const payload = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    return (payload['address'] ?? raw) as PATCHCustomerAddressesAddressIdResponse;
  }

  async setDefaultAddress(addressId: string): Promise<PATCHCustomerAddressesAddressIdResponse> {
    const raw = await this.callLocation<unknown>('set_default_address', {address_id: addressId});
    const payload = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    return (payload['address'] ?? raw) as PATCHCustomerAddressesAddressIdResponse;
  }

  async deleteAddress(addressId: string): Promise<DELETECustomerAddressesAddressIdResponse> {
    const raw = await this.callLocation<unknown>('delete_address', {address_id: addressId});
    return {deleted: Boolean((raw as Record<string, unknown> | null)?.['success']), addressId};
  }

  saveCurrentLocation(input: {
    latitude: number;
    longitude: number;
    accuracyM?: number;
    capturedAt?: string;
    source?: 'device_gps' | 'manual_pin';
  }): Promise<{location: {latitude: number; longitude: number; accuracy_m?: number | null; source?: string; captured_at?: string}}> {
    return this.callLocation<{location: {latitude: number; longitude: number; accuracy_m?: number | null; source?: string; captured_at?: string}}>('save_current_location', {
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy_m: input.accuracyM ?? null,
      captured_at: input.capturedAt ?? new Date().toISOString(),
      source: input.source ?? 'device_gps',
    });
  }

  async getCurrentLocation(): Promise<{location: {latitude: number; longitude: number; accuracy_m?: number | null; source?: string; captured_at?: string} | null}> {
    return this.callLocation<{location: {latitude: number; longitude: number; accuracy_m?: number | null; source?: string; captured_at?: string} | null}>('get_current_location', {});
  }

  getBookingHistory(): Promise<GETCustomerProfileBookingHistoryResponse> {
    return this.callFoundation<GETCustomerProfileBookingHistoryResponse>('booking_history', {});
  }

  async searchLocations(query: {
    q: string;
    limit?: number;
    countryCodes?: string;
  }): Promise<GETCustomerLocationsSearchResponse> {
    const raw = await this.callLocation<unknown>('geocode_address', {address: query.q});
    const payload = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    const result = normalizeNominatimResult(payload['result']);
    return result ? [result] : [];
  }

  async reverseGeocode(lat: number, lon: number): Promise<GETCustomerLocationsReverseResponse> {
    const raw = await this.callLocation<unknown>('geocode_address', {latitude: lat, longitude: lon});
    const payload = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    const result = normalizeNominatimResult(payload['result']);
    if (!result) throw new Error('No address could be resolved for the selected coordinates.');
    return result;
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
    if (!uploadTarget) {
      throw new Error('Profile image upload is not available from the current customer backend.');
    }
    const formData = new FormData();
    formData.append('fileId', signed.fileId);
    formData.append('file', file);
    const response = await fetch(uploadTarget, {method: 'POST', body: formData});
    if (!response.ok) {
      throw new Error('The image upload failed. Please try again.');
    }
    return signed;
  }

  // Guard helper for validating UUID-like backend IDs vs local preview IDs
  isBackendRecord(row: AppwriteRow | {id?: string} | null | undefined): boolean {
    const id = row?.id ?? '';
    return Boolean(id) && !id.startsWith('req-') && !id.startsWith('bk-') && !id.startsWith('addr-');
  }
}
