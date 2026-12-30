import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideRouter} from '@angular/router';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {SupabaseClient, User} from '@supabase/supabase-js';
import {RegisterPage} from './register-page';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';

describe('RegisterPage', () => {
  let fixture: ComponentFixture<RegisterPage>;
  let component: RegisterPage;
  let customerApi: CustomerApiService;
  let store: VokkoStore;
  let auth: SupabaseClient['auth'];

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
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
        provideRouter([
          {path: 'login', children: []},
          {path: 'profile/legal/terms', children: []},
          {path: 'profile/legal/privacy', children: []},
        ]),
      ],
    }).compileComponents();

    customerApi = TestBed.inject(CustomerApiService);
    store = TestBed.inject(VokkoStore);
    auth = (customerApi as unknown as {supabase: SupabaseClient}).supabase.auth;
    fixture = TestBed.createComponent(RegisterPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('requires displayName and sends display_name in the registration payload', async () => {
    component.form.patchValue({
      firstName: 'Ada',
      lastName: 'Obi',
      displayName: '@adaobi',
      email: 'ada@example.com',
      phone: '+2348012345678',
      password: 'Password123',
      confirmPassword: 'Password123',
      agreeTerms: true,
    });
    expect(component.form.valid).toBe(true);

    const mockUser = {
      id: 'user-1',
      email: 'ada@example.com',
      app_metadata: {role: 'customer'},
      user_metadata: {
        first_name: 'Ada',
        last_name: 'Obi',
        display_name: 'adaobi',
        phone: '+2348012345678',
      },
    } as unknown as User;

    const supabase = (customerApi as unknown as {supabase: SupabaseClient}).supabase;
    const profileInsert = vi.fn().mockResolvedValue({data: null, error: null});
    vi.spyOn(supabase, 'from').mockImplementation((table: string) => {
      expect(table).toBe('profiles');
      return {insert: profileInsert} as never;
    });

    const signUp = vi.spyOn(auth, 'signUp').mockResolvedValue({
      data: {user: mockUser, session: null},
      error: null,
    } as never);

    await component.submit();
    fixture.detectChanges();

    expect(signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ada@example.com',
        password: 'Password123',
        options: expect.objectContaining({
          data: {
            first_name: 'Ada',
            last_name: 'Obi',
            display_name: 'adaobi',
            phone: '+2348012345678',
          },
        }),
      }),
    );
    expect(profileInsert).toHaveBeenCalledWith({
      id: 'user-1',
      email: 'ada@example.com',
      first_name: 'Ada',
      last_name: 'Obi',
      display_name: 'adaobi',
      phone: '+2348012345678',
      profile_url: null,
      role: 'customer',
      is_active: true,
    });
    expect(component.pendingVerificationEmail()).toBe('ada@example.com');
    expect(store.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('vokko_profile_v2')).toBeNull();
  });

  it('allows registration without the optional phone number', async () => {
    component.form.patchValue({
      firstName: 'Ada',
      lastName: 'Obi',
      displayName: 'adaobi',
      email: 'ada@example.com',
      phone: '',
      password: 'Password123',
      confirmPassword: 'Password123',
      agreeTerms: true,
    });
    expect(component.form.valid).toBe(true);

    const supabase = (customerApi as unknown as {supabase: SupabaseClient}).supabase;
    const profileInsert = vi.fn().mockResolvedValue({data: null, error: null});
    vi.spyOn(supabase, 'from').mockImplementation((table: string) => {
      expect(table).toBe('profiles');
      return {insert: profileInsert} as never;
    });

    const signUp = vi.spyOn(auth, 'signUp').mockResolvedValue({
      data: {
        user: {id: 'user-2', email: 'ada@example.com', app_metadata: {}, user_metadata: {}} as unknown as User,
        session: null,
      },
      error: null,
    } as never);

    await component.submit();
    expect(signUp).toHaveBeenCalledTimes(1);
    const payload = signUp.mock.calls[0]?.[0] as {options?: {data?: Record<string, unknown>}};
    expect(payload.options?.data?.['display_name']).toBe('adaobi');
    expect(payload.options?.data?.['phone']).toBeUndefined();
    expect(profileInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'user-2',
        phone: null,
        role: 'customer',
        is_active: true,
      }),
    );
  });

  it('focuses and blocks submission when displayName is missing', async () => {
    const signUp = vi.spyOn(auth, 'signUp');
    component.form.patchValue({
      firstName: 'Ada',
      lastName: 'Obi',
      displayName: '',
      email: 'ada@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      agreeTerms: true,
    });

    await component.submit();
    fixture.detectChanges();

    expect(signUp).not.toHaveBeenCalled();
    expect(component.activeField()).toBe('displayName');
    expect((fixture.nativeElement as HTMLElement).querySelector('#reg-display-name')).not.toBeNull();
  });

  it('blocks submission when passwords do not match', async () => {
    const signUp = vi.spyOn(auth, 'signUp');
    component.form.patchValue({
      firstName: 'Ada',
      lastName: 'Obi',
      displayName: 'adaobi',
      email: 'ada@example.com',
      password: 'Password123',
      confirmPassword: 'DifferentPassword123',
      agreeTerms: true,
    });

    await component.submit();
    fixture.detectChanges();

    expect(signUp).not.toHaveBeenCalled();
    expect(component.mismatchError()).toBe(true);
    expect(component.activeField()).toBe('confirmPassword');
  });

  it('sends a signup verification resend request when requested', async () => {
    const resend = vi.spyOn(auth, 'resend').mockResolvedValue({data: {}, error: null} as never);
    component.pendingVerificationEmail.set('ada@example.com');
    component.resendCooldown.set(0);

    await component.resendVerificationEmail();
    fixture.detectChanges();

    expect(resend).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'signup',
        email: 'ada@example.com',
      }),
    );
    expect(component.resendSuccess()).toBeTruthy();
  });
});
