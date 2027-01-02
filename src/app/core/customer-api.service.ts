import {HttpClient, HttpErrorResponse, HttpHeaders, HttpParams} from '@angular/common/http';
import {computed, inject, Injectable, InjectionToken, signal} from '@angular/core';
import {firstValueFrom, timeout, TimeoutError} from 'rxjs';
import {
  createClient,
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
  type Session,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';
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
  CustomerAddressRow,
  CustomerAuthSessionUser,
  CustomerCatalogueAction,
  CustomerCatalogueEnvelope,
  CustomerCategoryRow,
  CustomerProductRow,
  CustomerProductVariationRow,
  CustomerRegisterDto,
  CustomerServiceGroupRow,
  CustomerServiceOperationRow,
  CustomerSubcategoryRow,
  DELETECustomerAddressesAddressIdResponse,
  DELETECustomerNotificationsDevicesResponse,
  FlagReviewDto,
  ForgotPasswordDto,
  FundLogisticsAllocationDto,
  GetCatalogueProductsQuery,
  GETCustomerAddressesResponse,
  GETCustomerAuthMeResponse,
  GETCustomerBookingsBookingIdResponse,
  GETCustomerBookingsResponse,
  GETCustomerCategoriesResponse,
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
  SearchCatalogueProductsQuery,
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
    lower.includes('token is expired') ||
    lower.includes('jwt expired') ||
    lower.includes('session expired') ||
    lower.includes('refresh_token_not_found') ||
    lower.includes('refresh_token_already_used') ||
    lower.includes('session_not_found')
  ) {
    return 'Your session has expired. Please sign in again.';
  }
  if (status === 401 && rawMsg.trim()) {
    return rawMsg.trim();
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

export interface VokkoClientEnvironment {
  readonly vokkoApiBaseUrl: string;
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
}

export const VOKKO_ENVIRONMENT = new InjectionToken<VokkoClientEnvironment>('VOKKO_ENVIRONMENT', {
  providedIn: 'root',
  factory: () => environment,
});

@Injectable({providedIn: 'root'})
export class CustomerApiService {
  private readonly http = inject(HttpClient);
  private readonly env = inject(VOKKO_ENVIRONMENT);

  // Supabase Auth owns session persistence, refresh rotation and recovery callbacks.
  private readonly supabase: SupabaseClient;
  private readonly isSupabaseConfigured = Boolean(
    this.env.supabaseUrl &&
      this.env.supabasePublishableKey &&
      !this.env.supabasePublishableKey.includes('REPLACE_WITH_YOUR_PROJECT_KEY'),
  );
  private readonly _accessToken = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  readonly expiresAt = signal<string | null>(null);
  readonly authUser = signal<CustomerAuthSessionUser | null>(null);
  readonly sessionStatus = signal<'restoring' | 'authenticated' | 'unauthenticated'>('restoring');
  readonly authInitialized = computed(() => this.sessionStatus() !== 'restoring');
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
      this.env.supabaseUrl || 'https://missing-project.supabase.co',
      this.env.supabasePublishableKey || 'missing-supabase-publishable-key',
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
      this.supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          this.applySupabaseSession(null, true);
          return;
        }
        this.applySupabaseSession(session, event !== 'INITIAL_SESSION' || Boolean(session));
      });
    }

    this.sessionReady = this.isSupabaseConfigured
      ? this.supabase.auth
          .getSession()
          .then(({data}) => this.applySupabaseSession(data.session, true))
          .catch(() => this.applySupabaseSession(null, true))
      : Promise.resolve().then(() => {
          this.sessionStatus.set('unauthenticated');
        });
  }

  async initializeSession(): Promise<void> {
    await this.sessionReady;
    if (this.sessionStatus() === 'restoring') {
      this.sessionStatus.set(this.hasLiveSession() ? 'authenticated' : 'unauthenticated');
    }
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

  private applySupabaseSession(session: Session | null, markInitialized = false): void {
    this._accessToken.set(session?.access_token ?? null);
    this._refreshToken.set(session?.refresh_token ?? null);
    this.expiresAt.set(
      session?.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
    );
    this.authUser.set(session?.user ? this.mapSupabaseUser(session.user) : null);
    if (session?.access_token) {
      this.sessionStatus.set('authenticated');
    } else if (markInitialized || this.sessionStatus() !== 'restoring') {
      this.sessionStatus.set('unauthenticated');
    }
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
      [firstName, lastName].filter(Boolean).join(' ') ||
      displayName;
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
    const publishableKey = (this.env.supabasePublishableKey ?? '').trim();
    if (publishableKey) {
      headers = headers.set('apikey', publishableKey);
    }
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

  private effectiveApiBaseUrl(): string {
    return (this.env.vokkoApiBaseUrl ?? '').trim().replace(/\/+$/, '');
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
    const timeoutMs = options?.timeoutMs ?? (isSafeGet ? 15000 : 30000);
    const params = this.toHttpParams(options?.query);
    const url = resolveVokkoApiUrl(path, this.effectiveApiBaseUrl());

    try {
      if (withAuth) {
        await this.initializeSession();
        if (this.isSupabaseConfigured) {
          const {data} = await this.supabase.auth.getSession().catch(() => ({data: {session: null}}));
          if (data.session?.access_token) {
            this.applySupabaseSession(data.session);
          }
        }
      }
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
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (isSafeGet && isOnline && retriesLeft > 0 && isTransient) {
        const attemptIndex = 2 - retriesLeft;
        const backoffMs = Math.min(2500, 600 * Math.pow(2, attemptIndex));
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        return this.request<T>(method, path, {...options, retriesLeft: retriesLeft - 1});
      }
      this.lastError.set(apiErr);
      throw new CustomerApiError(apiErr);
    }
  }

  private isRevokedOrInvalidRefreshError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const e = err as {status?: number; code?: string; message?: string};
    const status = typeof e.status === 'number' ? e.status : 0;
    const msg = `${e.code ?? ''} ${e.message ?? ''}`.toLowerCase();
    if (status === 400 || status === 401 || status === 403) {
      return (
        msg.includes('invalid') ||
        msg.includes('expired') ||
        msg.includes('revoked') ||
        msg.includes('refresh_token') ||
        msg.includes('refresh token') ||
        msg.includes('not found') ||
        msg.includes('already used')
      );
    }
    return (
      msg.includes('invalid_grant') ||
      msg.includes('refresh_token_not_found') ||
      msg.includes('refresh_token_already_used') ||
      msg.includes('session_not_found')
    );
  }

  private async tryRefreshSession(): Promise<boolean> {
    if (!this.isSupabaseConfigured || !this._refreshToken()) return false;
    if (this.refreshInFlight) return this.refreshInFlight;

    const failedToken = this._accessToken();
    this.refreshInFlight = (async () => {
      try {
        // Check if Supabase autoRefreshToken already rotated the session before refreshing manually.
        const current = await this.supabase.auth.getSession().catch(() => ({data: {session: null}}));
        if (
          current.data.session?.access_token &&
          current.data.session.access_token !== failedToken
        ) {
          this.applySupabaseSession(current.data.session);
          return true;
        }

        const {data, error} = await this.supabase.auth.refreshSession();
        if (error) {
          // Only sign out when the refresh token is genuinely invalid or revoked.
          // Preserve session on temporary network/offline failures so customers are not logged out.
          if (this.isRevokedOrInvalidRefreshError(error)) {
            await this.supabase.auth.signOut({scope: 'local'}).catch(() => undefined);
            this.clearSession();
          }
          return false;
        }
        if (!data.session) {
          if (typeof navigator === 'undefined' || navigator.onLine !== false) {
            await this.supabase.auth.signOut({scope: 'local'}).catch(() => undefined);
            this.clearSession();
          }
          return false;
        }
        this.applySupabaseSession(data.session);
        return true;
      } catch (err: unknown) {
        if (this.isRevokedOrInvalidRefreshError(err)) {
          this.clearSession();
        }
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
  private callFoundation<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/foundation', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      retrySafe: ['me', 'health', 'firebase_config', 'booking_history'].includes(action),
    });
  }

  private callMarketplace<T>(action: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', '/marketplace', {
      body: {action, ...(body && typeof body === 'object' ? body : {payload: body})},
      retrySafe: ['discover_services', 'get_public_provider'].includes(action),
    });
  }

  private cleanInvokePayload(payload?: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (!payload) return out;
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined && val !== null && val !== '') {
        out[key] = val;
      }
    }
    return out;
  }

  private async extractFunctionsInvokeError(
    err: unknown,
    path: string,
    timedOut: boolean,
  ): Promise<ApiErrorResponse> {
    if (err instanceof CustomerApiError) return err.apiError;
    if (timedOut) {
      return {
        success: false,
        statusCode: 408,
        errorCode: 'RequestTimeout',
        message: 'Connection timed out while loading the service catalogue. Please try again.',
        path,
        timestamp: new Date().toISOString(),
      };
    }

    const errName =
      err && typeof err === 'object' && 'name' in err ? String((err as {name: unknown}).name) : '';

    if (err instanceof FunctionsHttpError || errName === 'FunctionsHttpError') {
      const ctx = (err as {context?: unknown}).context as
        | {
            status?: number;
            statusText?: string;
            clone?: () => {json?: () => Promise<unknown>; text?: () => Promise<string>};
            json?: () => Promise<unknown>;
            text?: () => Promise<string>;
          }
        | undefined;
      let statusCode = typeof ctx?.status === 'number' && ctx.status > 0 ? ctx.status : 400;
      let payload: unknown = null;
      if (ctx) {
        try {
          const reader = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
          if (typeof reader.json === 'function') {
            payload = await reader.json();
          } else if (typeof reader.text === 'function') {
            const txt = await reader.text();
            payload = txt && txt.trim().startsWith('{') ? JSON.parse(txt) : txt;
          }
        } catch {
          // Ignore body parse errors and fall back to error message
        }
      }

      if (payload && typeof payload === 'object') {
        const obj = payload as Record<string, unknown>;
        if (typeof obj['statusCode'] === 'number') statusCode = obj['statusCode'];
        const rawMsg =
          typeof obj['message'] === 'string'
            ? obj['message']
            : Array.isArray(obj['message'])
              ? obj['message'].map(String).join(' · ')
              : typeof obj['error'] === 'string'
                ? obj['error']
                : obj['error'] &&
                    typeof obj['error'] === 'object' &&
                    'message' in (obj['error'] as object)
                  ? String((obj['error'] as {message: unknown}).message)
                  : (err as Error).message || 'Catalogue request failed';
        return {
          success: false,
          statusCode,
          errorCode: String(obj['errorCode'] ?? obj['code'] ?? 'FunctionsHttpError'),
          message: cleanSupabaseErrorMessage(rawMsg, statusCode),
          path,
          timestamp: new Date().toISOString(),
        };
      }
      if (typeof payload === 'string' && payload.trim()) {
        return {
          success: false,
          statusCode,
          errorCode: 'FunctionsHttpError',
          message: cleanSupabaseErrorMessage(payload.trim(), statusCode),
          path,
          timestamp: new Date().toISOString(),
        };
      }
      return {
        success: false,
        statusCode,
        errorCode: 'FunctionsHttpError',
        message: cleanSupabaseErrorMessage((err as Error)?.message || 'Catalogue request failed', statusCode),
        path,
        timestamp: new Date().toISOString(),
      };
    }

    if (err instanceof FunctionsRelayError || errName === 'FunctionsRelayError') {
      return {
        success: false,
        statusCode: 502,
        errorCode: 'FunctionsRelayError',
        message: 'Service catalogue relay is temporarily unavailable. Please try again.',
        path,
        timestamp: new Date().toISOString(),
      };
    }

    if (
      err instanceof FunctionsFetchError ||
      errName === 'FunctionsFetchError' ||
      errName === 'AbortError'
    ) {
      return {
        success: false,
        statusCode: 0,
        errorCode: 'FunctionsFetchError',
        message: 'Unable to reach the service catalogue. Check your internet connection and try again.',
        path,
        timestamp: new Date().toISOString(),
      };
    }

    return extractApiError(err, path);
  }

  private async invokeCustomerCatalogue<T = CustomerCatalogueEnvelope>(
    action: CustomerCatalogueAction,
    payload?: Record<string, unknown>,
    options?: {
      retryOn401?: boolean;
      retriesLeft?: number;
      timeoutMs?: number;
    },
  ): Promise<T> {
    this.assertSupabaseConfigured();
    const retryOn401 = options?.retryOn401 ?? true;
    const retriesLeft = options?.retriesLeft ?? 2;
    const timeoutMs = options?.timeoutMs ?? 15000;
    const path = `/customer-catalogue/${action}`;

    try {
      await this.initializeSession();
      const {data: sessionData} = await this.supabase.auth
        .getSession()
        .catch(() => ({data: {session: null}}));
      if (sessionData.session?.access_token) {
        this.applySupabaseSession(sessionData.session);
      }
      if (!this._accessToken()) {
        throw new CustomerApiError({
          success: false,
          statusCode: 401,
          errorCode: 'Unauthorized',
          message: 'Please sign in to access the service catalogue.',
          path,
          timestamp: new Date().toISOString(),
        });
      }

      this.lastError.set(null);
      const body = {action, ...this.cleanInvokePayload(payload)};
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      let timer: ReturnType<typeof setTimeout> | undefined;

      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          controller?.abort();
          reject(new TimeoutError());
        }, timeoutMs);
      });

      let invokeResult: {data: T | null; error: unknown};
      try {
        invokeResult = await Promise.race([
          this.supabase.functions.invoke<T>('customer-catalogue', {
            body,
            ...(controller ? {signal: controller.signal} : {}),
          }),
          timeoutPromise,
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }

      if (invokeResult.error) {
        const apiErr = await this.extractFunctionsInvokeError(invokeResult.error, path, timedOut);
        throw new CustomerApiError(apiErr);
      }

      const data = invokeResult.data;
      if (data && typeof data === 'object' && 'success' in data && (data as {success: unknown}).success === false) {
        const resObj = data as Record<string, unknown>;
        const rawErrMsg =
          resObj['error'] && typeof resObj['error'] === 'object' && 'message' in (resObj['error'] as object)
            ? String((resObj['error'] as {message: unknown}).message)
            : String(resObj['error'] ?? resObj['message'] ?? 'Request failed');
        const statusCode = typeof resObj['statusCode'] === 'number' ? resObj['statusCode'] : 400;
        const apiErr: ApiErrorResponse = {
          success: false,
          statusCode,
          errorCode: String(resObj['errorCode'] ?? resObj['code'] ?? 'CatalogueError'),
          message: cleanSupabaseErrorMessage(rawErrMsg, statusCode),
          path,
          timestamp: new Date().toISOString(),
        };
        this.lastError.set(apiErr);
        throw new CustomerApiError(apiErr);
      }

      return (data ?? ({} as T)) as T;
    } catch (err: unknown) {
      const apiErr = extractApiError(err, path);
      if (retryOn401 && apiErr.statusCode === 401 && this._refreshToken()) {
        const refreshed = await this.tryRefreshSession();
        if (refreshed) {
          return this.invokeCustomerCatalogue<T>(action, payload, {
            ...options,
            retryOn401: false,
          });
        }
      }
      const isTransient =
        apiErr.statusCode === 0 ||
        apiErr.statusCode === 408 ||
        apiErr.statusCode === 502 ||
        apiErr.statusCode === 503 ||
        apiErr.statusCode === 504;
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (isOnline && retriesLeft > 0 && isTransient) {
        const attemptIndex = 2 - retriesLeft;
        const backoffMs = Math.min(2500, 600 * Math.pow(2, attemptIndex));
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        return this.invokeCustomerCatalogue<T>(action, payload, {
          ...options,
          retriesLeft: retriesLeft - 1,
        });
      }
      this.lastError.set(apiErr);
      throw new CustomerApiError(apiErr);
    }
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
      retrySafe: [
        'get_wallet',
        'list_wallet_transactions',
        'list_wallet_refunds',
        'list_notifications',
        'list_reviews',
        'list_banks',
        'list_payments',
        'verify_payment',
        'track_booking',
        'request_logistics_quotes',
      ].includes(action),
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
    const cleanFirstName = dto.first_name.trim();
    const cleanLastName = dto.last_name.trim();
    const cleanDisplayName = (dto.display_name ?? '').trim().replace(/^@+/, '');
    const cleanPhone = dto.phone?.trim() || null;
    const cleanProfileUrl = dto.profile_url?.trim() || null;

    const metadata: Record<string, unknown> = {
      first_name: cleanFirstName,
      last_name: cleanLastName,
    };
    if (cleanDisplayName) metadata['display_name'] = cleanDisplayName;
    if (cleanPhone) metadata['phone'] = cleanPhone;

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
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new CustomerApiError({
        success: false,
        statusCode: 400,
        errorCode: 'UserAlreadyExists',
        message: 'An account with this email already exists. Please log in instead.',
        path: '/auth/signup',
        timestamp: new Date().toISOString(),
      });
    }

    if (data.session) this.applySupabaseSession(data.session);

    // Condition public.profiles write to RLS:
    // - Anon role (no session yet while waiting for email verification) ONLY has INSERT permission,
    //   so do NOT chain .select() or call .upsert()/.update() here.
    // - Authenticated role (when session is returned immediately) also has SELECT/UPDATE/INSERT.
    const profilePayload = {
      id: data.user.id,
      email: (data.user.email ?? dto.email).trim(),
      first_name: cleanFirstName,
      last_name: cleanLastName,
      display_name: cleanDisplayName || null,
      phone: cleanPhone,
      profile_url: cleanProfileUrl,
      role: 'customer',
      is_active: true,
    };

    const {error: profileErr} = await this.supabase
      .from('profiles')
      .insert(profilePayload);

    if (profileErr) {
      if (profileErr.code === '23505') {
        if (data.session) {
          const {error: syncErr} = await this.supabase
            .from('profiles')
            .update({
              first_name: cleanFirstName,
              last_name: cleanLastName,
              display_name: cleanDisplayName || null,
              phone: cleanPhone,
              profile_url: cleanProfileUrl,
            })
            .eq('id', data.user.id);
          if (syncErr) throw this.toDatabaseError(syncErr, '/profiles', 'profile');
        }
      } else {
        throw this.toDatabaseError(profileErr, '/profiles', 'profile');
      }
    }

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

  async resendSignupEmail(email: string): Promise<{sent: boolean; message: string}> {
    this.assertSupabaseConfigured();
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/login?verified=1` : undefined;
    const {error} = await this.supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      ...(redirectTo ? {options: {emailRedirectTo: redirectTo}} : {}),
    });
    if (error) throw this.toAuthError(error, '/auth/resend');
    return {
      sent: true,
      message: 'Verification email sent. Check your inbox and spam folder.',
    };
  }

  async verifyPhone(dto: VerifyPhoneOtpDto): Promise<POSTCustomerAuthVerifyPhoneResponse> {
    this.assertSupabaseConfigured();
    const {data, error} = await this.supabase.auth.verifyOtp({
      phone: dto.phone.trim(),
      token: dto.token.trim(),
      type: 'sms',
    });
    if (error) throw this.toAuthError(error);
    if (data.session) this.applySupabaseSession(data.session);
    return {phoneVerified: Boolean(data.user?.phone_confirmed_at), userId: data.user?.id ?? ''};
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

  // Customer Profile (public.profiles) & Addresses (public.addresses)
  // ==========================================================================
  private normalizeProfileRow(row: Record<string, unknown>): GETCustomerProfileResponse {
    const id = String(row['id'] ?? '');
    const firstName = row['first_name'] ? String(row['first_name']) : undefined;
    const lastName = row['last_name'] ? String(row['last_name']) : undefined;
    const displayName = row['display_name'] ? String(row['display_name']) : undefined;
    const fullName =
      (row['full_name'] ? String(row['full_name']) : '') ||
      [firstName, lastName].filter(Boolean).join(' ') ||
      displayName ||
      undefined;
    const profileUrl = row['profile_url']
      ? String(row['profile_url'])
      : row['avatar_url']
        ? String(row['avatar_url'])
        : null;

    return {
      ...(row as unknown as GETCustomerProfileResponse),
      id,
      $id: id,
      first_name: firstName,
      last_name: lastName,
      display_name: displayName,
      full_name: fullName,
      email: row['email'] ? String(row['email']) : undefined,
      phone: row['phone'] ? String(row['phone']) : undefined,
      profile_url: profileUrl,
      avatar_url: profileUrl,
      role: row['role'] ?? 'customer',
      is_active: row['is_active'] !== undefined ? Boolean(row['is_active']) : true,
      default_address: null,
    };
  }

  async getProfile(): Promise<GETCustomerProfileResponse> {
    const user = await this.resolveActiveSessionUser(
      '/profiles',
      'Please sign in to view your profile.',
    );

    const {data, error} = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) throw this.toDatabaseError(error, '/profiles', 'profile');
    if (data) {
      return this.normalizeProfileRow(data as Record<string, unknown>);
    }

    // Authenticated users have INSERT + SELECT privileges on public.profiles.
    // Seed the row if it wasn't created during signup (e.g. older account).
    const emailStr = typeof user.email === 'string' ? user.email.trim() : '';
    const fallbackDisplay =
      user.displayName?.trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      (emailStr ? emailStr.split('@')[0] : 'customer');
    const seedPayload = {
      id: user.id,
      email: emailStr,
      first_name: user.firstName?.trim() || 'Customer',
      last_name: user.lastName?.trim() || '',
      display_name: fallbackDisplay,
      phone: user.phone?.trim() || null,
      profile_url: null,
      role: 'customer',
      is_active: true,
    };

    const {data: inserted, error: insertErr} = await this.supabase
      .from('profiles')
      .insert(seedPayload)
      .select('*')
      .single();

    if (insertErr) {
      if (insertErr.code === '23505') {
        const retry = await this.supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        if (retry.error) throw this.toDatabaseError(retry.error, '/profiles', 'profile');
        return this.normalizeProfileRow(retry.data as Record<string, unknown>);
      }
      throw this.toDatabaseError(insertErr, '/profiles', 'profile');
    }

    return this.normalizeProfileRow(inserted as Record<string, unknown>);
  }

  async updateProfile(dto: UpdateCustomerProfileDto): Promise<PATCHCustomerProfileResponse> {
    const user = await this.resolveActiveSessionUser(
      '/profiles',
      'Please sign in to update your profile.',
    );

    const patch: Record<string, unknown> = {};
    if (dto.first_name !== undefined) patch['first_name'] = dto.first_name.trim() || null;
    if (dto.last_name !== undefined) patch['last_name'] = dto.last_name.trim() || null;
    if (dto.display_name !== undefined) {
      patch['display_name'] = dto.display_name.trim().replace(/^@+/, '') || null;
    }
    if (dto.phone !== undefined) patch['phone'] = dto.phone.trim() || null;
    if (dto.email !== undefined) patch['email'] = dto.email.trim() || null;
    if (dto.profile_url !== undefined) patch['profile_url'] = dto.profile_url.trim() || null;

    if (Object.keys(patch).length === 0) {
      return this.getProfile();
    }

    const {data, error} = await this.supabase
      .from('profiles')
      .update(patch)
      .eq('id', user.id)
      .select('*')
      .maybeSingle();

    if (error) throw this.toDatabaseError(error, '/profiles', 'profile');
    if (data) {
      return this.normalizeProfileRow(data as Record<string, unknown>);
    }

    const emailStr =
      (patch['email'] as string | null | undefined) ??
      (typeof user.email === 'string' ? user.email.trim() : '');
    const insertPayload = {
      id: user.id,
      email: emailStr,
      first_name:
        (patch['first_name'] as string | null | undefined) ?? (user.firstName?.trim() || 'Customer'),
      last_name: (patch['last_name'] as string | null | undefined) ?? (user.lastName?.trim() || ''),
      display_name:
        (patch['display_name'] as string | null | undefined) ??
        (user.displayName?.trim() || (emailStr ? emailStr.split('@')[0] : 'customer')),
      phone: (patch['phone'] as string | null | undefined) ?? (user.phone?.trim() || null),
      profile_url: (patch['profile_url'] as string | null | undefined) ?? null,
      role: 'customer',
      is_active: true,
    };

    const {data: inserted, error: insertErr} = await this.supabase
      .from('profiles')
      .insert(insertPayload)
      .select('*')
      .single();

    if (insertErr) throw this.toDatabaseError(insertErr, '/profiles', 'profile');
    return this.normalizeProfileRow(inserted as Record<string, unknown>);
  }

  private async resolveActiveSessionUser(
    path = '/addresses',
    missingMessage = 'Please sign in to manage your saved addresses.',
  ): Promise<CustomerAuthSessionUser> {
    this.assertSupabaseConfigured();
    await this.initializeSession();

    const {data, error} = await this.supabase.auth.getSession();
    if (!error && data.session?.user) {
      this.applySupabaseSession(data.session);
      return this.mapSupabaseUser(data.session.user);
    }

    if (this._refreshToken()) {
      const refreshed = await this.tryRefreshSession();
      if (refreshed && this.authUser()) {
        return this.authUser()!;
      }
    }

    const userRes = await this.supabase.auth.getUser().catch(() => ({data: {user: null}, error: null}));
    if (userRes.data.user) {
      const mapped = this.mapSupabaseUser(userRes.data.user);
      this.authUser.set(mapped);
      return mapped;
    }

    throw new CustomerApiError({
      success: false,
      statusCode: 401,
      errorCode: 'MissingActiveUser',
      message: missingMessage,
      path,
      timestamp: new Date().toISOString(),
    });
  }

  private normalizeCoordinatePair(
    lat?: number | null,
    lng?: number | null,
  ): {latitude: number | null; longitude: number | null} {
    const validLat =
      typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
    const validLng =
      typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
    if (validLat && validLng) {
      // Preserve exact coordinate values without rounding or altering precision.
      return {
        latitude: lat,
        longitude: lng,
      };
    }
    return {latitude: null, longitude: null};
  }

  private toDatabaseError(
    error: {message: string; code?: string; details?: string; hint?: string},
    path = '/addresses',
    resource: 'address' | 'profile' = 'address',
  ): CustomerApiError {
    const message =
      resource === 'profile'
        ? error.code === '23505'
          ? 'A profile already exists for this account or username.'
          : error.code === '42501'
            ? 'Database permission denied for profiles. Verify RLS policies for anon insert and authenticated access.'
            : error.message || 'Could not save profile to the database.'
        : error.code === '23505'
          ? 'Only one default address is allowed. Please try saving again.'
          : error.code === '42501'
            ? 'Database permission denied for addresses. Verify RLS policies for authenticated users.'
            : error.message || 'Could not save address to the database.';
    return new CustomerApiError({
      success: false,
      statusCode: error.code === '42501' ? 403 : 400,
      errorCode: error.code || 'DatabaseError',
      message,
      path,
      timestamp: new Date().toISOString(),
    });
  }

  private normalizeAddressRow(row: Record<string, unknown>): CustomerAddressRow {
    const id = String(row['id'] ?? '');
    const lat = row['latitude'] !== null && row['latitude'] !== undefined && row['latitude'] !== ''
      ? Number(row['latitude'])
      : null;
    const lng = row['longitude'] !== null && row['longitude'] !== undefined && row['longitude'] !== ''
      ? Number(row['longitude'])
      : null;
    const addressLine = String(row['address_line'] ?? row['formatted_address'] ?? row['street'] ?? '');
    return {
      ...(row as unknown as CustomerAddressRow),
      id,
      $id: id,
      user_id: row['user_id'] ? String(row['user_id']) : undefined,
      label: row['label'] ? String(row['label']) : 'Home',
      recipient_name: row['recipient_name'] ? String(row['recipient_name']) : null,
      recipient_phone: row['recipient_phone'] ? String(row['recipient_phone']) : null,
      address_line: addressLine,
      formatted_address: addressLine,
      street: addressLine,
      landmark: row['landmark'] ? String(row['landmark']) : null,
      city: row['city'] ? String(row['city']) : null,
      state: row['state'] ? String(row['state']) : null,
      country: row['country'] ? String(row['country']) : 'Nigeria',
      latitude: lat !== null && Number.isFinite(lat) ? lat : null,
      longitude: lng !== null && Number.isFinite(lng) ? lng : null,
      is_default: Boolean(row['is_default']),
      geocoding_status: (row['geocoding_status'] as CustomerAddressRow['geocoding_status']) ?? 'unverified',
      geocoded_at: row['geocoded_at'] ? String(row['geocoded_at']) : null,
    };
  }

  async listAddresses(): Promise<GETCustomerAddressesResponse> {
    const user = await this.resolveActiveSessionUser();
    const {data, error} = await this.supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', {ascending: false})
      .order('created_at', {ascending: false});

    if (error) throw this.toDatabaseError(error, '/addresses');
    return (Array.isArray(data) ? data : []).map((row) =>
      this.normalizeAddressRow(row as Record<string, unknown>),
    );
  }

  async createAddress(dto: CreateAddressDto): Promise<POSTCustomerAddressesResponse> {
    const user = await this.resolveActiveSessionUser();
    const coords = this.normalizeCoordinatePair(dto.latitude, dto.longitude);
    const hasCoords = coords.latitude !== null && coords.longitude !== null;
    const addressLine = (dto.addressLine ?? dto.formattedAddress ?? dto.street ?? '').trim();
    if (!addressLine) {
      throw new CustomerApiError({
        success: false,
        statusCode: 400,
        errorCode: 'ValidationError',
        message: 'Address line is required.',
        path: '/addresses',
        timestamp: new Date().toISOString(),
      });
    }

    const isDefault = Boolean(dto.isDefault);
    if (isDefault) {
      const {error: unsetErr} = await this.supabase
        .from('addresses')
        .update({is_default: false})
        .eq('user_id', user.id)
        .eq('is_default', true);
      if (unsetErr) throw this.toDatabaseError(unsetErr, '/addresses');
    }

    const defaultRecipientName =
      dto.recipientName?.trim() ||
      user.fullName?.trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      user.displayName?.trim() ||
      null;
    const defaultRecipientPhone = dto.recipientPhone?.trim() || user.phone?.trim() || null;
    const landmark = (dto.landmark ?? dto.deliveryInstructions ?? '').trim() || null;
    const geocodingStatus = dto.geocodingStatus ?? (hasCoords ? 'verified' : 'unverified');

    const payload = {
      user_id: user.id,
      label: (dto.label ?? 'Home').trim() || null,
      recipient_name: defaultRecipientName,
      recipient_phone: defaultRecipientPhone,
      address_line: addressLine,
      landmark,
      city: dto.city?.trim() || null,
      state: dto.state?.trim() || null,
      country: dto.country?.trim() || 'Nigeria',
      latitude: coords.latitude,
      longitude: coords.longitude,
      is_default: isDefault,
      geocoding_status: geocodingStatus,
      geocoded_at: geocodingStatus === 'verified' ? new Date().toISOString() : null,
    };

    const {data, error} = await this.supabase
      .from('addresses')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw this.toDatabaseError(error, '/addresses');
    return this.normalizeAddressRow(data as Record<string, unknown>);
  }

  async updateAddress(
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<PATCHCustomerAddressesAddressIdResponse> {
    const user = await this.resolveActiveSessionUser();

    if (dto.isDefault === true) {
      const {error: unsetErr} = await this.supabase
        .from('addresses')
        .update({is_default: false})
        .eq('user_id', user.id)
        .eq('is_default', true)
        .neq('id', addressId);
      if (unsetErr) throw this.toDatabaseError(unsetErr, `/addresses/${addressId}`);
    }

    const patch: Record<string, unknown> = {};
    if (dto.label !== undefined) patch['label'] = dto.label.trim() || null;
    if (dto.recipientName !== undefined) patch['recipient_name'] = dto.recipientName.trim() || null;
    if (dto.recipientPhone !== undefined) patch['recipient_phone'] = dto.recipientPhone.trim() || null;
    if (dto.addressLine !== undefined || dto.formattedAddress !== undefined || dto.street !== undefined) {
      const line = (dto.addressLine ?? dto.formattedAddress ?? dto.street ?? '').trim();
      if (line) patch['address_line'] = line;
    }
    if (dto.landmark !== undefined || dto.deliveryInstructions !== undefined) {
      patch['landmark'] = (dto.landmark ?? dto.deliveryInstructions ?? '').trim() || null;
    }
    if (dto.city !== undefined) patch['city'] = dto.city.trim() || null;
    if (dto.state !== undefined) patch['state'] = dto.state.trim() || null;
    if (dto.country !== undefined) patch['country'] = dto.country.trim() || 'Nigeria';
    if (dto.isDefault !== undefined) patch['is_default'] = dto.isDefault;

    if (dto.latitude !== undefined || dto.longitude !== undefined) {
      const coords = this.normalizeCoordinatePair(dto.latitude, dto.longitude);
      patch['latitude'] = coords.latitude;
      patch['longitude'] = coords.longitude;
      const status =
        dto.geocodingStatus ??
        (coords.latitude !== null && coords.longitude !== null ? 'verified' : 'unverified');
      patch['geocoding_status'] = status;
      patch['geocoded_at'] = status === 'verified' ? new Date().toISOString() : null;
    } else if (dto.geocodingStatus !== undefined) {
      patch['geocoding_status'] = dto.geocodingStatus;
      patch['geocoded_at'] = dto.geocodingStatus === 'verified' ? new Date().toISOString() : null;
    }

    const {data, error} = await this.supabase
      .from('addresses')
      .update(patch)
      .eq('id', addressId)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (error) throw this.toDatabaseError(error, `/addresses/${addressId}`);
    return this.normalizeAddressRow(data as Record<string, unknown>);
  }

  async deleteAddress(addressId: string): Promise<DELETECustomerAddressesAddressIdResponse> {
    const user = await this.resolveActiveSessionUser();
    const {error} = await this.supabase
      .from('addresses')
      .delete()
      .eq('id', addressId)
      .eq('user_id', user.id);

    if (error) throw this.toDatabaseError(error, `/addresses/${addressId}`);
    return {deleted: true, addressId};
  }

  getBookingHistory(): Promise<GETCustomerProfileBookingHistoryResponse> {
    return this.callFoundation<GETCustomerProfileBookingHistoryResponse>('booking_history', {});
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
  // Customer Catalogue ('customer-catalogue' Supabase Edge Function)
  // ==========================================================================
  private unwrapArray<T>(raw: unknown, keys: string[]): T[] {
    if (Array.isArray(raw)) return raw as T[];
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      for (const k of keys) {
        if (Array.isArray(obj[k])) return obj[k] as T[];
      }
      if (obj['data']) {
        if (Array.isArray(obj['data'])) return obj['data'] as T[];
        if (typeof obj['data'] === 'object') {
          const inner = obj['data'] as Record<string, unknown>;
          for (const k of keys) {
            if (Array.isArray(inner[k])) return inner[k] as T[];
          }
        }
      }
    }
    return [];
  }

  private normalizeProductsResponse(
    raw: CustomerCatalogueEnvelope | CustomerProductRow[] | null | undefined,
    fallbackPage = 1,
    fallbackLimit = 50,
  ): GETCustomerProductsResponse {
    const items = this.unwrapArray<CustomerProductRow>(raw, [
      'products',
      'catalogue_products',
      'items',
    ]);
    const obj = raw && !Array.isArray(raw) && typeof raw === 'object' ? raw : {};
    const inner =
      obj['data'] && !Array.isArray(obj['data']) && typeof obj['data'] === 'object'
        ? (obj['data'] as Record<string, unknown>)
        : {};
    const pag =
      (obj.pagination && typeof obj.pagination === 'object'
        ? obj.pagination
        : inner['pagination'] && typeof inner['pagination'] === 'object'
          ? (inner['pagination'] as Record<string, unknown>)
          : undefined) ?? {};
    const page = Number(pag['page'] ?? obj.page ?? inner['page'] ?? fallbackPage) || fallbackPage;
    const limit =
      Number(pag['limit'] ?? obj.limit ?? inner['limit'] ?? fallbackLimit) || fallbackLimit;
    const total =
      Number(pag['total'] ?? obj.total ?? inner['total'] ?? items.length) || items.length;
    const rawTotalPages = Number(
      pag['totalPages'] ??
        pag['total_pages'] ??
        obj.totalPages ??
        obj.total_pages ??
        inner['totalPages'] ??
        inner['total_pages'] ??
        0,
    );
    const totalPages =
      rawTotalPages > 0 ? rawTotalPages : Math.max(1, Math.ceil(total / Math.max(1, limit)));

    return {
      items,
      pagination: {page, limit, total, totalPages},
    };
  }

  async getServiceGroups(): Promise<CustomerServiceGroupRow[]> {
    const data = await this.invokeCustomerCatalogue<CustomerCatalogueEnvelope | CustomerServiceGroupRow[]>(
      'get_service_groups',
    );
    return this.unwrapArray<CustomerServiceGroupRow>(data, ['service_groups', 'groups', 'items']);
  }

  async getServiceCategories(query?: {
    service_group_id?: string;
  }): Promise<CustomerCategoryRow[]> {
    const data = await this.invokeCustomerCatalogue<CustomerCatalogueEnvelope | CustomerCategoryRow[]>(
      'get_service_categories',
      query ? {service_group_id: query.service_group_id} : undefined,
    );
    return this.unwrapArray<CustomerCategoryRow>(data, [
      'service_categories',
      'categories',
      'items',
    ]);
  }

  async getSubcategories(query?: {
    category_id?: string;
    service_group_id?: string;
  }): Promise<CustomerSubcategoryRow[]> {
    const data = await this.invokeCustomerCatalogue<CustomerCatalogueEnvelope | CustomerSubcategoryRow[]>(
      'get_subcategories',
      query
        ? {
            category_id: query.category_id,
            service_group_id: query.service_group_id,
          }
        : undefined,
    );
    return this.unwrapArray<CustomerSubcategoryRow>(data, [
      'subcategories',
      'service_subcategories',
      'items',
    ]);
  }

  async getCatalogueProducts(
    query?: GetCatalogueProductsQuery,
  ): Promise<GETCustomerProductsResponse> {
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 50;
    const data = await this.invokeCustomerCatalogue<CustomerCatalogueEnvelope | CustomerProductRow[]>(
      'get_catalogue_products',
      {
        category_id: query?.category_id,
        subcategory_id: query?.subcategory_id,
        service_group_id: query?.service_group_id,
        page,
        limit,
      },
    );
    return this.normalizeProductsResponse(data, page, limit);
  }

  async getProductDetails(productId: string): Promise<CustomerProductRow> {
    const data = await this.invokeCustomerCatalogue<CustomerCatalogueEnvelope | CustomerProductRow>(
      'get_product_details',
      {product_id: productId},
    );
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const rec = data as CustomerCatalogueEnvelope;
      if (rec.product && typeof rec.product === 'object') return rec.product;
      if (rec.product_details && typeof rec.product_details === 'object') return rec.product_details;
      if (rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data)) {
        const inner = rec.data as Record<string, unknown>;
        if (inner['product'] && typeof inner['product'] === 'object') {
          return inner['product'] as CustomerProductRow;
        }
        return inner as unknown as CustomerProductRow;
      }
    }
    return data as CustomerProductRow;
  }

  async getProductVariations(productId: string): Promise<CustomerProductVariationRow[]> {
    const data = await this.invokeCustomerCatalogue<
      CustomerCatalogueEnvelope | CustomerProductVariationRow[]
    >('get_product_variations', {product_id: productId});
    return this.unwrapArray<CustomerProductVariationRow>(data, [
      'variations',
      'product_variations',
      'items',
    ]);
  }

  async getServiceOperations(query?: {
    service_group_id?: string;
    category_id?: string;
  }): Promise<CustomerServiceOperationRow[]> {
    const data = await this.invokeCustomerCatalogue<
      CustomerCatalogueEnvelope | CustomerServiceOperationRow[]
    >(
      'get_service_operations',
      query
        ? {
            service_group_id: query.service_group_id,
            category_id: query.category_id,
          }
        : undefined,
    );
    return this.unwrapArray<CustomerServiceOperationRow>(data, [
      'service_operations',
      'operations',
      'items',
    ]);
  }

  async searchCatalogueProducts(
    query: SearchCatalogueProductsQuery,
  ): Promise<GETCustomerProductsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const data = await this.invokeCustomerCatalogue<CustomerCatalogueEnvelope | CustomerProductRow[]>(
      'search_catalogue_products',
      {
        search: query.search,
        category_id: query.category_id,
        subcategory_id: query.subcategory_id,
        service_group_id: query.service_group_id,
        page,
        limit,
      },
    );
    return this.normalizeProductsResponse(data, page, limit);
  }

  // Compatibility helpers delegating to 'customer-catalogue'
  listCategories(): Promise<GETCustomerCategoriesResponse> {
    return this.getServiceCategories();
  }

  listProducts(query?: {
    categoryId?: string;
    subcategoryId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<GETCustomerProductsResponse> {
    if (query?.search?.trim()) {
      return this.searchCatalogueProducts({
        search: query.search.trim(),
        category_id: query.categoryId,
        subcategory_id: query.subcategoryId,
        page: query.page,
        limit: query.limit,
      });
    }
    return this.getCatalogueProducts({
      category_id: query?.categoryId,
      subcategory_id: query?.subcategoryId,
      page: query?.page,
      limit: query?.limit,
    });
  }

  getProduct(productId: string): Promise<GETCustomerProductsProductIdResponse> {
    return this.getProductDetails(productId);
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

  // Convenience helper to upload a file to signed upload URL with MIME/size validation and explicit error propagation
  async uploadFileToBucket(
    bucket: CreateSignedUploadDto['bucket'],
    file: File,
  ): Promise<POSTCustomerStorageSignedUploadResponse> {
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const maxBytes = 5 * 1024 * 1024;
    if (bucket === 'profile-images') {
      if (!allowedMimes.has(file.type)) {
        throw new CustomerApiError({
          success: false,
          statusCode: 400,
          errorCode: 'InvalidFileType',
          message: 'Please select a JPEG, PNG, or WebP image.',
          path: '/storage/signed-upload',
          timestamp: new Date().toISOString(),
        });
      }
      if (file.size > maxBytes) {
        throw new CustomerApiError({
          success: false,
          statusCode: 400,
          errorCode: 'FileTooLarge',
          message: 'Profile image must be 5 MB or smaller.',
          path: '/storage/signed-upload',
          timestamp: new Date().toISOString(),
        });
      }
    }

    const signed = await this.createSignedUpload({
      bucket,
      fileName: file.name,
      mimeType: file.type || 'image/jpeg',
      fileSizeBytes: file.size,
    });
    const uploadTarget = signed.signedUploadUrl || signed.uploadEndpoint;
    if (!uploadTarget) {
      throw new CustomerApiError({
        success: false,
        statusCode: 500,
        errorCode: 'MissingUploadTarget',
        message: 'Upload URL was not returned by the server. Please try again.',
        path: '/storage/signed-upload',
        timestamp: new Date().toISOString(),
      });
    }
    const formData = new FormData();
    formData.append('fileId', signed.fileId);
    formData.append('file', file);
    const uploadRes = await fetch(uploadTarget, {method: 'POST', body: formData});
    if (!uploadRes.ok) {
      throw new CustomerApiError({
        success: false,
        statusCode: uploadRes.status,
        errorCode: 'StorageUploadFailed',
        message: 'Could not upload your image to storage. Please check your connection and try again.',
        path: '/storage/signed-upload',
        timestamp: new Date().toISOString(),
      });
    }
    return signed;
  }

  // Guard helper for validating UUID-like backend IDs vs local preview IDs
  isBackendRecord(row: AppwriteRow | {id?: string} | null | undefined): boolean {
    const id = row?.id ?? '';
    return Boolean(id) && !id.startsWith('req-') && !id.startsWith('bk-') && !id.startsWith('addr-');
  }
}
