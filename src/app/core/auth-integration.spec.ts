import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Session, SupabaseClient, User} from '@supabase/supabase-js';
import {CustomerApiService, cleanSupabaseErrorMessage} from './customer-api.service';

vi.mock('../../environments/environment', () => ({
  environment: {
    vokkoApiBaseUrl: 'https://example.supabase.co/functions/v1',
    supabaseUrl: 'https://example.supabase.co',
    supabasePublishableKey: 'sb_publishable_test_key',
  },
}));

describe('Supabase customer authentication', () => {
  let customerApi: CustomerApiService;
  let auth: SupabaseClient['auth'];

  const user = {
    id: 'customer-123',
    email: 'customer@example.com',
    email_confirmed_at: '2026-12-27T10:00:00.000Z',
    phone_confirmed_at: null,
    phone: null,
    created_at: '2026-12-27T09:00:00.000Z',
    last_sign_in_at: '2026-12-27T10:00:00.000Z',
    app_metadata: {provider: 'email'},
    user_metadata: {
      first_name: 'Ada',
      last_name: 'Okafor',
      phone: '+2348012345678',
    },
  } as unknown as User;

  const session = {
    access_token: 'supabase-access-token',
    refresh_token: 'supabase-refresh-token',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user,
  } as Session;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({providers: [provideHttpClient()]});
    customerApi = TestBed.inject(CustomerApiService);
    auth = (customerApi as unknown as {supabase: SupabaseClient}).supabase.auth;
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('authenticates through Supabase and exposes the Supabase access token to marketplace API calls', async () => {
    vi.spyOn(auth, 'signInWithPassword').mockResolvedValue({
      data: {user, session},
      error: null,
    } as never);

    const result = await customerApi.login({
      email: 'customer@example.com',
      password: 'StrongPassword123',
    });

    expect(result.accessToken).toBe('supabase-access-token');
    expect(result.refreshToken).toBe('supabase-refresh-token');
    expect(result.user.id).toBe('customer-123');
    expect(result.user.firstName).toBe('Ada');
    expect(customerApi.hasLiveSession()).toBe(true);
  });

  it('registers with first/last name and optional phone in Supabase user metadata', async () => {
    const signUp = vi.spyOn(auth, 'signUp').mockResolvedValue({
      data: {user, session: null},
      error: null,
    } as never);

    const result = await customerApi.register({
      email: 'customer@example.com',
      password: 'StrongPassword123',
      first_name: 'Ada',
      last_name: 'Okafor',
      phone: '+2348012345678',
    });

    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'customer@example.com',
      password: 'StrongPassword123',
      options: expect.objectContaining({
        data: {
          first_name: 'Ada',
          last_name: 'Okafor',
          phone: '+2348012345678',
        },
      }),
    }));
    expect(result.userId).toBe('customer-123');
    expect(result.emailVerificationRequired).toBe(true);
  });

  it('verifies the signup email OTP with Supabase Auth', async () => {
    const verifyOtp = vi.spyOn(auth, 'verifyOtp').mockResolvedValue({
      data: {user, session},
      error: null,
    } as never);

    const result = await customerApi.verifyEmail({
      email: 'customer@example.com',
      token: '123456',
    });

    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'customer@example.com',
      token: '123456',
      type: 'signup',
    });
    expect(result.emailVerified).toBe(true);
    expect(customerApi.hasLiveSession()).toBe(true);
  });

  it('sends password recovery through Supabase and returns the reset route', async () => {
    const recover = vi.spyOn(auth, 'resetPasswordForEmail').mockResolvedValue({
      data: {},
      error: null,
    } as never);

    const result = await customerApi.forgotPassword({
      email: 'customer@example.com',
      redirectTo: 'https://vokko-lake.vercel.app/reset-password',
    });

    expect(recover).toHaveBeenCalledWith('customer@example.com', {
      redirectTo: 'https://vokko-lake.vercel.app/reset-password',
    });
    expect(result.sent).toBe(true);
  });

  it('updates the password through the active Supabase recovery session', async () => {
    const updateUser = vi.spyOn(auth, 'updateUser').mockResolvedValue({
      data: {user},
      error: null,
    } as never);

    const result = await customerApi.resetPassword({newPassword: 'NewStrongPassword123'});

    expect(updateUser).toHaveBeenCalledWith({password: 'NewStrongPassword123'});
    expect(result.passwordUpdated).toBe(true);
  });

  it('signs out of the local Supabase session', async () => {
    vi.spyOn(auth, 'signOut').mockResolvedValue({error: null} as never);
    await customerApi.login.bind(customerApi);
    // Set the in-memory session through the SDK's supported method.
    vi.spyOn(auth, 'setSession').mockResolvedValue({
      data: {user, session},
      error: null,
    } as never);
    await customerApi.setSessionFromTokens(session.access_token, session.refresh_token);

    const result = await customerApi.logout();

    expect(result.loggedOut).toBe(true);
    expect(customerApi.hasLiveSession()).toBe(false);
  });

  it('normalizes common Supabase authentication errors', () => {
    expect(cleanSupabaseErrorMessage('Invalid login credentials', 400)).toBe(
      'Invalid email or password. Please check your credentials and try again.',
    );
    expect(cleanSupabaseErrorMessage('User already registered', 400)).toBe(
      'An account with this email already exists. Please log in instead.',
    );
    expect(cleanSupabaseErrorMessage('Email not confirmed', 400)).toBe(
      'Your email address has not been confirmed yet. Please verify your email or check your inbox.',
    );
  });
});
