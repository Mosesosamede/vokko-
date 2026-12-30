import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {Session, SupabaseClient, User} from '@supabase/supabase-js';
import {CustomerApiService, VOKKO_ENVIRONMENT, cleanSupabaseErrorMessage} from './customer-api.service';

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
      display_name: 'adaobi',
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
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        {
          provide: VOKKO_ENVIRONMENT,
          useValue: {
            vokkoApiBaseUrl: 'https://example.supabase.co/functions/v1',
            supabaseUrl: 'https://example.supabase.co',
            supabasePublishableKey: 'sb_publishable_test_key',
          },
        },
      ],
    });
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

  it('registers with first/last name, display_name and optional phone and inserts public.profiles without select when anon', async () => {
    const supabase = (customerApi as unknown as {supabase: SupabaseClient}).supabase;
    const signUp = vi.spyOn(auth, 'signUp').mockResolvedValue({
      data: {user, session: null},
      error: null,
    } as never);
    const insertMock = vi.fn().mockResolvedValue({data: null, error: null});
    const fromSpy = vi.spyOn(supabase, 'from').mockImplementation((table: string) => {
      expect(table).toBe('profiles');
      return {insert: insertMock} as never;
    });

    const result = await customerApi.register({
      email: 'customer@example.com',
      password: 'StrongPassword123',
      first_name: 'Ada',
      last_name: 'Okafor',
      display_name: '@adaobi',
      phone: '+2348012345678',
    });

    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'customer@example.com',
      password: 'StrongPassword123',
      options: expect.objectContaining({
        data: {
          first_name: 'Ada',
          last_name: 'Okafor',
          display_name: 'adaobi',
          phone: '+2348012345678',
        },
      }),
    }));
    expect(fromSpy).toHaveBeenCalledWith('profiles');
    expect(insertMock).toHaveBeenCalledWith({
      id: 'customer-123',
      email: 'customer@example.com',
      first_name: 'Ada',
      last_name: 'Okafor',
      display_name: 'adaobi',
      phone: '+2348012345678',
      profile_url: null,
      role: 'customer',
      is_active: true,
    });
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

  it('routes Edge Function requests to supabaseUrl/functions/v1 when vokkoApiBaseUrl is the legacy Render host', () => {
    const legacyApi = (customerApi as unknown as {
      env: {vokkoApiBaseUrl: string; supabaseUrl: string; supabasePublishableKey: string};
      effectiveApiBaseUrl: () => string;
      buildHeaders: (withAuth: boolean) => {get: (name: string) => string | null};
    });
    const orig = legacyApi.env.vokkoApiBaseUrl;
    try {
      (legacyApi as unknown as {env: {vokkoApiBaseUrl: string}}).env = {
        ...legacyApi.env,
        vokkoApiBaseUrl: 'https://vokko-api-staging.onrender.com',
      };
      expect(legacyApi.effectiveApiBaseUrl()).toBe('https://example.supabase.co/functions/v1');
      expect(legacyApi.buildHeaders(false).get('apikey')).toBe('sb_publishable_test_key');
    } finally {
      (legacyApi as unknown as {env: {vokkoApiBaseUrl: string}}).env = {
        ...legacyApi.env,
        vokkoApiBaseUrl: orig,
      };
    }
  });

  it('verifies phone OTP directly with Supabase Auth verifyOtp without calling /auth', async () => {
    const verifyOtp = vi.spyOn(auth, 'verifyOtp').mockResolvedValue({
      data: {
        user: {...user, phone_confirmed_at: '2026-12-27T10:00:00.000Z'},
        session,
      },
      error: null,
    } as never);

    const result = await customerApi.verifyPhone({
      phone: '+2348012345678',
      token: '654321',
    });

    expect(verifyOtp).toHaveBeenCalledWith({
      phone: '+2348012345678',
      token: '654321',
      type: 'sms',
    });
    expect(result.phoneVerified).toBe(true);
    expect(result.userId).toBe('customer-123');
  });

  it('preserves real 401 server messages instead of always reporting an expired session', () => {
    expect(cleanSupabaseErrorMessage('Invalid API key for this endpoint', 401)).toBe(
      'Invalid API key for this endpoint',
    );
    expect(cleanSupabaseErrorMessage('JWT expired', 401)).toBe(
      'Your session has expired. Please sign in again.',
    );
  });

  it('inserts directly into public.addresses matching the schema and unsets previous default first', async () => {
    const supabase = (customerApi as unknown as {supabase: SupabaseClient}).supabase;
    vi.spyOn(auth, 'getSession').mockResolvedValue({
      data: {session},
      error: null,
    } as never);

    const updateEqCalls: [string, unknown][] = [];
    const insertPayloads: Record<string, unknown>[] = [];

    const fromSpy = vi.spyOn(supabase, 'from').mockImplementation((table: string) => {
      expect(table).toBe('addresses');
      return {
        update: () => ({
          eq: (col: string, val: unknown) => {
            updateEqCalls.push([col, val]);
            return {
              eq: (col2: string, val2: unknown) => {
                updateEqCalls.push([col2, val2]);
                return Promise.resolve({data: null, error: null});
              },
            };
          },
        }),
        insert: (payload: Record<string, unknown>) => {
          insertPayloads.push(payload);
          return {
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {id: 'addr-uuid-1', ...payload},
                  error: null,
                }),
            }),
          };
        },
      } as never;
    });

    const created = await customerApi.createAddress({
      label: 'Home',
      addressLine: '12 Adeola Odeku St, Victoria Island',
      formattedAddress: '12 Adeola Odeku St, Victoria Island',
      landmark: 'Near Zenith Bank',
      city: 'Lagos',
      state: 'Lagos State',
      country: 'Nigeria',
      latitude: 6.428147329,
      longitude: 3.421958141,
      isDefault: true,
    });

    expect(fromSpy).toHaveBeenCalledWith('addresses');
    expect(updateEqCalls).toEqual([
      ['user_id', 'customer-123'],
      ['is_default', true],
    ]);
    expect(insertPayloads).toHaveLength(1);
    expect(insertPayloads[0]).toMatchObject({
      user_id: 'customer-123',
      label: 'Home',
      recipient_name: 'Ada Okafor',
      recipient_phone: '+2348012345678',
      address_line: '12 Adeola Odeku St, Victoria Island',
      landmark: 'Near Zenith Bank',
      city: 'Lagos',
      state: 'Lagos State',
      country: 'Nigeria',
      latitude: 6.428147329,
      longitude: 3.421958141,
      is_default: true,
      geocoding_status: 'verified',
    });
    expect(typeof insertPayloads[0]['geocoded_at']).toBe('string');
    expect(created.id).toBe('addr-uuid-1');
    expect(created.recipient_name).toBe('Ada Okafor');
    expect(created.recipient_phone).toBe('+2348012345678');
  });

  it('transitions sessionStatus from restoring to authenticated/unauthenticated across initializeSession and logout', async () => {
    await customerApi.initializeSession();
    expect(customerApi.authInitialized()).toBe(true);
    expect(customerApi.sessionStatus()).toBe('unauthenticated');

    vi.spyOn(auth, 'signInWithPassword').mockResolvedValue({
      data: {user, session},
      error: null,
    } as never);
    await customerApi.login({
      email: 'customer@example.com',
      password: 'StrongPassword123',
    });
    expect(customerApi.sessionStatus()).toBe('authenticated');

    vi.spyOn(auth, 'signOut').mockResolvedValue({error: null} as never);
    await customerApi.logout();
    expect(customerApi.sessionStatus()).toBe('unauthenticated');
  });

  it('ignores 23505 duplicate key on anon signup profile insert without calling select or update', async () => {
    const supabase = (customerApi as unknown as {supabase: SupabaseClient}).supabase;
    vi.spyOn(auth, 'signUp').mockResolvedValue({
      data: {user, session: null},
      error: null,
    } as never);
    const updateSpy = vi.fn();
    const selectSpy = vi.fn();
    vi.spyOn(supabase, 'from').mockReturnValue({
      insert: vi.fn().mockResolvedValue({
        data: null,
        error: {code: '23505', message: 'duplicate key value violates unique constraint'},
      }),
      update: updateSpy,
      select: selectSpy,
    } as never);

    const result = await customerApi.register({
      email: 'customer@example.com',
      password: 'StrongPassword123',
      first_name: 'Ada',
      last_name: 'Okafor',
      display_name: 'adaobi',
    });

    expect(result.userId).toBe('customer-123');
    expect(updateSpy).not.toHaveBeenCalled();
    expect(selectSpy).not.toHaveBeenCalled();
  });

  it('reads and seeds public.profiles for authenticated users and updates without altering role', async () => {
    const supabase = (customerApi as unknown as {supabase: SupabaseClient}).supabase;
    vi.spyOn(auth, 'getSession').mockResolvedValue({
      data: {session},
      error: null,
    } as never);

    const insertedPayloads: Record<string, unknown>[] = [];
    const updatedPayloads: Record<string, unknown>[] = [];

    vi.spyOn(supabase, 'from').mockImplementation((table: string) => {
      expect(table).toBe('profiles');
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({data: null, error: null}),
          }),
        }),
        insert: (payload: Record<string, unknown>) => {
          insertedPayloads.push(payload);
          return {
            select: () => ({
              single: () => Promise.resolve({data: payload, error: null}),
            }),
          };
        },
        update: (patch: Record<string, unknown>) => {
          updatedPayloads.push(patch);
          return {
            eq: (col: string, val: unknown) => {
              expect(col).toBe('id');
              expect(val).toBe('customer-123');
              return {
                select: () => ({
                  maybeSingle: () =>
                    Promise.resolve({
                      data: {
                        id: 'customer-123',
                        email: 'customer@example.com',
                        role: 'customer',
                        is_active: true,
                        ...patch,
                      },
                      error: null,
                    }),
                }),
              };
            },
          };
        },
      } as never;
    });

    const seeded = await customerApi.getProfile();
    expect(insertedPayloads).toHaveLength(1);
    expect(insertedPayloads[0]).toMatchObject({
      id: 'customer-123',
      email: 'customer@example.com',
      first_name: 'Ada',
      last_name: 'Okafor',
      display_name: 'adaobi',
      phone: '+2348012345678',
      role: 'customer',
      is_active: true,
    });
    expect(seeded.display_name).toBe('adaobi');

    const updated = await customerApi.updateProfile({
      first_name: 'Adaeze',
      display_name: '@adaeze',
      profile_url: 'https://cdn.example.com/avatar.png',
    });
    expect(updatedPayloads).toHaveLength(1);
    expect(updatedPayloads[0]).toEqual({
      first_name: 'Adaeze',
      display_name: 'adaeze',
      profile_url: 'https://cdn.example.com/avatar.png',
    });
    expect(updatedPayloads[0]).not.toHaveProperty('role');
    expect(updated.first_name).toBe('Adaeze');
    expect(updated.profile_url).toBe('https://cdn.example.com/avatar.png');
  });

  it('removes redundant /location Edge Function methods in favor of Leaflet + Nominatim', () => {
    const apiRecord = customerApi as unknown as Record<string, unknown>;
    expect(apiRecord['searchLocations']).toBeUndefined();
    expect(apiRecord['reverseGeocode']).toBeUndefined();
    expect(apiRecord['getMapConfig']).toBeUndefined();
    expect(apiRecord['callLocation']).toBeUndefined();
  });
});
