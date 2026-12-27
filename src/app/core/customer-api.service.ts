import {HttpClient, HttpErrorResponse, HttpHeaders, HttpParams} from '@angular/common/http';
import {computed, inject, Injectable, signal} from '@angular/core';
import {firstValueFrom, timeout, TimeoutError} from 'rxjs';
import {createClient, type Session, type SupabaseClient, type User} from '@supabase/supabase-js';
import {environment} from '../../environments/environment';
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

  // Supabase Auth owns session persistence, refresh rotation and recovery callbacks.
  private readonly supabase: SupabaseClient;
  private readonly isSupabaseConfigured = Boolean(
    environment.supabaseUrl &&
      environment.supabasePublishableKey &&
      !environment.supabasePublishableKey.includes('REPLACE_WITH_YOUR_PROJECT_KEY'),
  );
  private readonly _accessToken = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  readonly expiresAt = signal<string | null>(null);
  readonly authUser = signal<CustomerAuthSessionUser | null>(null);
  readonly lastError = signal<ApiErrorResponse | null>(null);
  readonly hasLiveSession = computed(() => Boolean(this._accessToken()));

  private refreshInFlight: Promise<boolean> | null = null;
  private readonly sessionReady: Promise<void>;

  constructor() {
    // Discard the previous custom token cache; Supabase Auth now owns the session lifecycle.
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('blimi_customer_session_v1');
      }
    } catch {
      // Browser storage may be unavailable; Supabase handles its own storage fallback.
    }

    this.supabase = createClient(
      environment.supabaseUrl || 'https://missing-project.supabase.co',
      environment.supabasePublishableKey || 'missing-supabase-publishable-key',
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'vokko.customer.auth.v1',
        },
      },
    );

    if (this.isSupabaseConfigured) {
      this.supabase.auth.onAuthStateChange((_event, session) => {
        this.applySupabaseSession(session);
      });
    }

    this.sessionReady = this.isSupabaseConfigured
      ? this.supabase.auth
          .getSession()
          .then(({data}) => this.applySupabaseSession(data.session))
          .catch(() => this.applySupabaseSession(null))
      : Promise.resolve();
  }

  async initializeSession(): Promise<void> {
    await this.sessionReady;
  }

  private assertSupabaseConfigured(): void {
    if (this.isSupabaseConfigured) return;
    throw new CustomerApiError({
      success: false,
      statusCode: 500,
      errorCode: 'SupabaseNotConfigured',
      message: 'Supabase Auth is not configured. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the VOKKO build environment.',
      path: '/auth',
      timestamp: new Date().toISOString(),
    });
  }

  private applySupabaseSession(session: Session | null): void {
    this._accessToken.set(session?.access_token ?? null);
    this._refreshToken.set(session?.refresh_token ?? null);
    this.expiresAt.set(
      session?.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
    );
    this.authUser.set(session?.user ? this.mapSupabaseUser(session.user) : null);
    this.lastError.set(null);
  }

  private mapSupabaseUser(user: User): CustomerAuthSessionUser {
    const metadata = user.user_metadata ?? {};
    const appMetadata = user.app_metadata ?? {};
    const firstName = String(metadata['first_name'] ?? metadata['firstName'] ?? '').trim();
    const lastName = String(metadata['last_name'] ?? metadata['lastName'] ?? '').trim();
    const displayName = String(metadata['display_name'] ?? metadata['displayName'] ?? '').trim();
    const fullName =
      String(metadata['full_name'] ?? metadata['fullName'] ?? '').trim() ||
      displayName ||
      [firstName, lastName].filter(Boolean).join(' ');
    return {
      id: user.id,
      email: user.email ?? '',
      role: (appMetadata['role'] ?? 'customer') as UserRole,
      accountStatus: appMetadata['account_status'] ?? 'active',
      emailVerified: Boolean(user.email_confirmed_at),
      phoneVerified: Boolean(user.phone_confirmed_at),
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      displayName: displayName || undefined,
      fullName: fullName || undefined,
      full_name: fullName || undefined,
      phone: String(user.phone ?? metadata['phone'] ?? '').trim() || undefined,
    };
  }

  private toAuthError(error: {message: string; status?: number}, path = '/auth'): CustomerApiError {
    const statusCode = error.status ?? 400;
    return new CustomerApiError({
      success: false,
      statusCode,
      errorCode: 'SupabaseAuthError',
      message: cleanSupabaseErrorMessage(error.message, statusCode),
      path,
      timestamp: new Date().toISOString(),
    });
  }

  async setSessionFromTokens(accessToken: string, refreshToken: string): Promise<void> {
    this.assertSupabaseConfigured();
    const {data, error} = await this.supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw this.toAuthError(error);
    this.applySupabaseSession(data.session);
  }

  private clearSession(): void {
    this.applySupabaseSession(null);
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
    const retriesLeft = options?.retriesLeft ?? (isSafeGet ? 1 : 0);
    const timeoutMs = options?.timeoutMs ?? (isSafeGet ? 15000 : 30000);
    const params = this.toHttpParams(options?.query);
    const url = resolveVokkoApiUrl(path);

    try {
      if (withAuth) await this.initializeSession();
      const headers = this.buildHeaders(withAuth);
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
        await new Promise((resolve) => setTimeout(resolve, 600));
        return this.request<T>(method, path, {...options, retriesLeft: retriesLeft - 1});
      }
      this.lastError.set(apiErr);
      throw new CustomerApiError(apiErr);
    }
  }

  private async tryRefreshSession(): Promise<boolean> {
    if (!this.isSupabaseConfigured || !this._refreshToken()) return false;
    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = (async () => {
      try {
        const {data, error} = await this.supabase.auth.refreshSession();
        if (error || !data.session) {
          await this.supabase.auth.signOut({scope: 'local'}).catch(() => undefined);
          this.clearSession();
          return false;
        }
        this.applySupabaseSession(data.session);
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
  // ==========================================================================
  // Customer Auth (Supabase Auth SDK)
  // ==========================================================================
  async register(dto: CustomerRegisterDto): Promise<POSTCustomerAuthRegisterResponse> {
    this.assertSupabaseConfigured();
    const metadata: Record<string, unknown> = {
      first_name: dto.first_name.trim(),
      last_name: dto.last_name.trim(),
    };
    if (dto.display_name?.trim()) metadata['display_name'] = dto.display_name.trim();
    if (dto.phone?.trim()) metadata['phone'] = dto.phone.trim();

    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/login?verified=1` : undefined;
    const {data, error} = await this.supabase.auth.signUp({
      email: dto.email.trim(),
      password: dto.password,
      options: {
        data: metadata,
        ...(redirectTo ? {emailRedirectTo: redirectTo} : {}),
      },
    });
    if (error) throw this.toAuthError(error);
    if (!data.user) {
      throw new CustomerApiError({
        success: false,
        statusCode: 500,
        errorCode: 'SignupUserMissing',
        message: 'Supabase did not return the newly registered user.',
        path: '/auth/signup',
        timestamp: new Date().toISOString(),
      });
    }
    if (data.session) this.applySupabaseSession(data.session);
    return {
      userId: data.user.id,
      email: data.user.email ?? dto.email.trim(),
      role: 'customer',
      emailVerificationRequired: !data.session,
    };
  }

  async login(dto: LoginDto): Promise<POSTCustomerAuthLoginResponse> {
    this.assertSupabaseConfigured();
    const {data, error} = await this.supabase.auth.signInWithPassword({
      email: dto.email.trim(),
      password: dto.password,
    });
    if (error) throw this.toAuthError(error);
    if (!data.session) {
      throw new CustomerApiError({
        success: false,
        statusCode: 401,
        errorCode: 'MissingAuthSession',
        message: 'Supabase did not return an active session. Verify your email and try again.',
        path: '/auth/token',
        timestamp: new Date().toISOString(),
      });
    }
    this.applySupabaseSession(data.session);
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: new Date(
        (data.session.expires_at ?? Math.floor(Date.now() / 1000) + data.session.expires_in) * 1000,
      ).toISOString(),
      user: this.mapSupabaseUser(data.user),
    };
  }

  async refresh(dto: RefreshSessionDto): Promise<POSTCustomerAuthRefreshResponse> {
    this.assertSupabaseConfigured();
    const {data, error} = await this.supabase.auth.refreshSession({
      refresh_token: dto.refreshToken,
    });
    if (error) throw this.toAuthError(error);
    if (!data.session) {
      throw new CustomerApiError({
        success: false,
        statusCode: 401,
        errorCode: 'RefreshSessionMissing',
        message: 'Your session has expired. Please sign in again.',
        path: '/auth/token',
        timestamp: new Date().toISOString(),
      });
    }
    this.applySupabaseSession(data.session);
    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: new Date(
        (data.session.expires_at ?? Math.floor(Date.now() / 1000) + data.session.expires_in) * 1000,
      ).toISOString(),
    };
  }

  async verifyEmail(dto: VerifyEmailOtpDto): Promise<POSTCustomerAuthVerifyEmailResponse> {
    this.assertSupabaseConfigured();
    const {data, error} = await this.supabase.auth.verifyOtp({
      email: dto.email.trim(),
      token: dto.token.trim(),
      type: 'signup',
    });
    if (error) throw this.toAuthError(error);
    if (data.session) this.applySupabaseSession(data.session);
    return {emailVerified: Boolean(data.user?.email_confirmed_at), userId: data.user?.id ?? ''};
  }

  // Phone OTP remains on the existing verified phone-auth integration until VOKKO
  // configures Supabase phone sign-in and an SMS provider for the customer project.
  verifyPhone(dto: VerifyPhoneOtpDto): Promise<POSTCustomerAuthVerifyPhoneResponse> {
    return this.callAuth<POSTCustomerAuthVerifyPhoneResponse>('verify_phone', dto, false);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<POSTCustomerAuthForgotPasswordResponse> {
    this.assertSupabaseConfigured();
    const redirectTo =
      dto.redirectTo ??
      (typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined);
    const {error} = await this.supabase.auth.resetPasswordForEmail(dto.email.trim(), {
      ...(redirectTo ? {redirectTo} : {}),
    });
    if (error) throw this.toAuthError(error);
    return {
      sent: true,
      message: 'Password reset instructions have been sent to your email.',
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<POSTCustomerAuthResetPasswordResponse> {
    this.assertSupabaseConfigured();
    const {data, error} = await this.supabase.auth.updateUser({password: dto.newPassword});
    if (error) throw this.toAuthError(error);
    if (!data.user) {
      throw new CustomerApiError({
        success: false,
        statusCode: 401,
        errorCode: 'PasswordUpdateUserMissing',
        message: 'Your password could not be updated. Request a new reset link.',
        path: '/auth/user',
        timestamp: new Date().toISOString(),
      });
    }
    return {passwordUpdated: true};
  }

  async logout(): Promise<POSTCustomerAuthLogoutResponse> {
    try {
      const {error} = await this.supabase.auth.signOut({scope: 'local'});
      if (error) throw this.toAuthError(error, '/auth/logout');
      return {loggedOut: true};
    } finally {
      this.clearSession();
    }
  }

  async me(): Promise<GETCustomerAuthMeResponse> {
    this.assertSupabaseConfigured();
    await this.initializeSession();
    const {data, error} = await this.supabase.auth.getUser();
    if (error) throw this.toAuthError(error, '/auth/user');
    const user = data.user;
    const metadata = user.user_metadata ?? {};
    const appMetadata = user.app_metadata ?? {};
    return {
      id: user.id,
      email: user.email ?? '',
      phone: user.phone ?? (metadata['phone'] as string | null) ?? null,
      role: (appMetadata['role'] as UserRole) ?? 'customer',
      account_status: appMetadata['account_status'] ?? 'active',
      email_verified: Boolean(user.email_confirmed_at),
      phone_verified: Boolean(user.phone_confirmed_at),
      last_login_at: user.last_sign_in_at ?? null,
      created_at: user.created_at,
    };
  }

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
    return this.callLocation<PATCHCustomerAddressesAddressIdResponse>('update_address', {
      address_id: addressId,
      ...dto,
    });
  }

  deleteAddress(addressId: string): Promise<DELETECustomerAddressesAddressIdResponse> {
    return this.callLocation<DELETECustomerAddressesAddressIdResponse>('delete_address', {
      address_id: addressId,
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
    return this.callLocation<GETCustomerLocationsSearchResponse>('geocode_address', {address: query.q});
  }

  reverseGeocode(lat: number, lon: number): Promise<GETCustomerLocationsReverseResponse> {
    return this.callLocation<GETCustomerLocationsReverseResponse>('geocode_address', {latitude: lat, longitude: lon});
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
