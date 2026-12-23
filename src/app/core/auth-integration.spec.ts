import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot} from '@angular/router';
import {describe, it, expect, beforeEach, afterEach} from 'vitest';
import {CustomerApiService, cleanSupabaseErrorMessage} from './customer-api.service';
import {VokkoStore} from './vokko-store';
import {authGuard, guestGuard} from './auth.guard';
import {environment} from '../../environments/environment';

describe('Supabase Authentication Integration', () => {
  let customerApi: CustomerApiService;
  let store: VokkoStore;
  let httpMock: HttpTestingController;

  const authUrl = `${environment.vokkoApiBaseUrl}/auth`;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          {path: 'login', children: []},
          {path: 'register', children: []},
          {path: '', children: []},
        ]),
      ],
    });

    customerApi = TestBed.inject(CustomerApiService);
    store = TestBed.inject(VokkoStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('sends correct login payload and unwraps Supabase data response', async () => {
    const loginPromise = customerApi.login({
      email: 'customer@example.com',
      password: 'StrongPassword123',
    });

    const req = httpMock.expectOne(authUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Content-Type')).toBe('application/json');
    expect(req.request.body).toEqual({
      action: 'login',
      email: 'customer@example.com',
      password: 'StrongPassword123',
    });

    // Supabase returns wrapped data structure
    req.flush({
      success: true,
      data: {
        access_token: 'sb-access-token-xyz',
        refresh_token: 'sb-refresh-token-abc',
        expires_in: 3600,
        user: {
          id: 'usr-123',
          email: 'customer@example.com',
          role: 'customer',
          user_metadata: {
            full_name: 'Jane Customer',
            phone: '+2348011223344',
          },
        },
      },
    });

    const res = await loginPromise;
    expect(res.accessToken).toBe('sb-access-token-xyz');
    expect(res.refreshToken).toBe('sb-refresh-token-abc');
    expect(res.user.id).toBe('usr-123');
    expect(res.user.email).toBe('customer@example.com');
    expect(res.user.fullName).toBe('Jane Customer');
    expect(customerApi.hasLiveSession()).toBe(true);

    // Session persisted in localStorage
    const saved = localStorage.getItem('blimi_customer_session_v1');
    expect(saved).toBeTruthy();
    expect(JSON.parse(saved!).accessToken).toBe('sb-access-token-xyz');
  });

  it('sends signup payload with first_name, last_name, and optional phone (without full_name)', async () => {
    const signupPromise = customerApi.register({
      email: 'newuser@example.com',
      password: 'StrongPassword123',
      first_name: 'Amina',
      last_name: 'Bello',
      display_name: 'amina_b',
      phone: '+2348099887766',
    });

    const req = httpMock.expectOne(authUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      action: 'signup',
      email: 'newuser@example.com',
      password: 'StrongPassword123',
      first_name: 'Amina',
      last_name: 'Bello',
      display_name: 'amina_b',
      phone: '+2348099887766',
    });
    expect('full_name' in req.request.body).toBe(false);

    req.flush({
      success: true,
      data: {
        user: {
          id: 'usr-456',
          email: 'newuser@example.com',
        },
        email_verification_required: true,
      },
    });

    const res = await signupPromise;
    expect(res.userId).toBe('usr-456');
    expect(res.email).toBe('newuser@example.com');
    expect(res.emailVerificationRequired).toBe(true);
  });

  it('omits phone from signup payload when empty', async () => {
    const signupPromise = customerApi.register({
      email: 'nophone@example.com',
      password: 'StrongPassword123',
      first_name: 'Ada',
      last_name: 'Obi',
      phone: '   ',
    });

    const req = httpMock.expectOne(authUrl);
    expect(req.request.body).toEqual({
      action: 'signup',
      email: 'nophone@example.com',
      password: 'StrongPassword123',
      first_name: 'Ada',
      last_name: 'Obi',
    });
    expect('phone' in req.request.body).toBe(false);
    expect('full_name' in req.request.body).toBe(false);

    req.flush({
      success: true,
      data: {user: {id: 'usr-789', email: 'nophone@example.com'}},
    });

    const res = await signupPromise;
    expect(res.userId).toBe('usr-789');
  });

  it('gracefully captures 400 Bad Request Supabase error bodies and provides friendly messages', async () => {
    const loginPromise = customerApi.login({
      email: 'invalid@example.com',
      password: 'wrongpassword',
    });

    const req = httpMock.expectOne(authUrl);
    req.flush(
      {
        error: 'Invalid login credentials',
        message: 'Invalid login credentials',
      },
      {status: 400, statusText: 'Bad Request'},
    );

    await expect(loginPromise).rejects.toThrow(
      'Invalid email or password. Please check your credentials and try again.',
    );
  });

  it('cleans various Supabase error codes into user-friendly feedback', () => {
    expect(cleanSupabaseErrorMessage('invalid_grant', 400)).toBe(
      'Invalid email or password. Please check your credentials and try again.',
    );
    expect(cleanSupabaseErrorMessage('User already registered', 400)).toBe(
      'An account with this email already exists. Please log in instead.',
    );
    expect(cleanSupabaseErrorMessage('Email not confirmed', 400)).toBe(
      'Your email address has not been confirmed yet. Please verify your email or check your inbox.',
    );
    expect(cleanSupabaseErrorMessage('Password should be at least 6 characters', 400)).toBe(
      'Password is too weak. Please choose a password with at least 6 characters.',
    );
  });

  it('sends refresh action and updates session', async () => {
    const refreshPromise = customerApi.refresh({
      refreshToken: 'current-refresh-token',
    });

    const req = httpMock.expectOne(authUrl);
    expect(req.request.body).toEqual({
      action: 'refresh',
      refresh_token: 'current-refresh-token',
      refreshToken: 'current-refresh-token',
    });

    req.flush({
      success: true,
      data: {
        access_token: 'new-access-token-789',
        refresh_token: 'new-refresh-token-012',
        expires_in: 3600,
      },
    });

    const res = await refreshPromise;
    expect(res.accessToken).toBe('new-access-token-789');
    expect(res.refreshToken).toBe('new-refresh-token-012');
  });

  it('sends logout action and clears session from memory and localStorage', async () => {
    // Setup existing session
    customerApi.setSession({
      accessToken: 'token-to-revoke',
      refreshToken: 'refresh-to-revoke',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      user: {
        id: 'usr-1',
        email: 'test@example.com',
        role: 'customer',
        accountStatus: 'active',
        emailVerified: true,
        phoneVerified: false,
      },
    });
    expect(customerApi.hasLiveSession()).toBe(true);
    expect(localStorage.getItem('blimi_customer_session_v1')).toBeTruthy();

    const logoutPromise = customerApi.logout();

    const req = httpMock.expectOne(authUrl);
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-to-revoke');
    expect(req.request.body).toEqual({
      action: 'logout',
      refresh_token: 'refresh-to-revoke',
    });

    req.flush({success: true, data: {logged_out: true}});

    const res = await logoutPromise;
    expect(res.loggedOut).toBe(true);
    expect(customerApi.hasLiveSession()).toBe(false);
    expect(localStorage.getItem('blimi_customer_session_v1')).toBeNull();
  });

  it('allows access in authGuard when live session is active', () => {
    customerApi.setSession({
      accessToken: 'active-token',
      refreshToken: 'active-refresh',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      user: {
        id: 'usr-active',
        email: 'active@example.com',
        role: 'customer',
        accountStatus: 'active',
        emailVerified: true,
        phoneVerified: false,
      },
    });
    store.isAuthenticated.set(true);

    const dummyRoute = {} as unknown as ActivatedRouteSnapshot;
    const dummyState = {} as unknown as RouterStateSnapshot;
    const canActivate = TestBed.runInInjectionContext(() => authGuard(dummyRoute, dummyState));
    expect(canActivate).toBe(true);

    const guestAllowed = TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect(guestAllowed).not.toBe(true);
  });

  it('sends forgot_password action to /auth and normalizes response', async () => {
    const forgotPromise = customerApi.forgotPassword({
      email: 'customer@example.com',
    });

    const req = httpMock.expectOne(authUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.body).toEqual({
      action: 'forgot_password',
      email: 'customer@example.com',
    });

    req.flush({
      success: true,
      data: {},
    });

    const res = await forgotPromise;
    expect(res.sent).toBe(true);
    expect(res.message).toBe('Password reset instructions have been sent to your email.');
  });

  it('extracts first_name, last_name, display_name, and phone from login session metadata', async () => {
    const loginPromise = customerApi.login({
      email: 'mosesoobaseki@gmail.com',
      password: 'StrongPassword123',
    });

    const req = httpMock.expectOne(authUrl);
    req.flush({
      success: true,
      data: {
        access_token: 'sb-access-token-123',
        refresh_token: 'sb-refresh-token-123',
        expires_in: 3600,
        user: {
          id: 'usr-moses',
          email: 'mosesoobaseki@gmail.com',
          role: 'customer',
          user_metadata: {
            first_name: 'Moses',
            last_name: 'Obaseki',
            display_name: 'moses_king',
            phone: '+2348012345678',
          },
        },
      },
    });

    const res = await loginPromise;
    expect(res.user.firstName).toBe('Moses');
    expect(res.user.lastName).toBe('Obaseki');
    expect(res.user.displayName).toBe('moses_king');
    expect(res.user.fullName).toBe('moses_king');
    expect(res.user.phone).toBe('+2348012345678');
  });

  it('unwraps data in getProfile and preserves first name, last name, username, and phone in store', async () => {
    const foundationUrl = `${environment.vokkoApiBaseUrl}/foundation`;
    const profilePromise = customerApi.getProfile();

    const req = httpMock.expectOne(foundationUrl);
    expect(req.request.body).toEqual({action: 'me'});

    req.flush({
      success: true,
      data: {
        id: 'usr-moses',
        first_name: 'Moses',
        last_name: 'Obaseki',
        display_name: 'moses_king',
        email: 'mosesoobaseki@gmail.com',
        phone: '+2348012345678',
        default_address: null,
      },
    });

    const p = await profilePromise;
    expect(p.first_name).toBe('Moses');
    expect(p.last_name).toBe('Obaseki');
    expect(p.display_name).toBe('moses_king');
    expect(p.phone).toBe('+2348012345678');
  });

  it('persists profile to localStorage and restores it without falling back to email name', () => {
    store.updateProfile({
      firstName: 'Moses',
      lastName: 'Obaseki',
      displayName: 'moses_king',
      fullName: 'Moses Obaseki',
      email: 'mosesoobaseki@gmail.com',
      phone: '+2348012345678',
    });

    const saved = localStorage.getItem('blimi_customer_profile_v1');
    expect(saved).toBeTruthy();
    const parsed = JSON.parse(saved!);
    expect(parsed.firstName).toBe('Moses');
    expect(parsed.lastName).toBe('Obaseki');
    expect(parsed.displayName).toBe('moses_king');
    expect(parsed.phone).toBe('+2348012345678');
    expect(parsed.fullName).not.toBe('mosesoobaseki');
  });
});
