import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {ActivatedRoute, provideRouter} from '@angular/router';
import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
import {ForgotPasswordPage} from './forgot-password-page';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';

describe('ForgotPasswordPage', () => {
  let fixture: ComponentFixture<ForgotPasswordPage>;
  let component: ForgotPasswordPage;
  let auth: SupabaseClient['auth'];

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ForgotPasswordPage],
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
          {path: 'forgot-password', children: []},
        ]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) => (key === 'email' ? 'test@example.com' : null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    const customerApi = TestBed.inject(CustomerApiService);
    auth = (customerApi as unknown as {supabase: SupabaseClient}).supabase.auth;
    fixture = TestBed.createComponent(ForgotPasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('initializes with email query param prefilled', () => {
    expect(component.form.controls.email.value).toBe('test@example.com');
    expect(component.submitted()).toBe(false);
  });

  it('submits forgot password and renders check email confirmation upon success', async () => {
    const recover = vi.spyOn(auth, 'resetPasswordForEmail').mockResolvedValue({
      data: {},
      error: null,
    } as never);

    component.form.controls.email.setValue('user@example.com');
    await component.submit();
    fixture.detectChanges();

    expect(recover).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({
        redirectTo: expect.stringContaining('/reset-password'),
      }),
    );
    expect(component.submitted()).toBe(true);
    expect(component.submittedEmail()).toBe('user@example.com');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Check your email');
    expect(compiled.textContent).toContain('user@example.com');
  });

  it('displays user-friendly error message when request fails', async () => {
    vi.spyOn(auth, 'resetPasswordForEmail').mockResolvedValue({
      data: null,
      error: {message: 'A valid email address is required.', status: 400},
    } as never);

    component.form.controls.email.setValue('invalid-email@fail.com');
    await component.submit();
    fixture.detectChanges();

    expect(component.submitted()).toBe(false);
    expect(component.errorMessage()).toBeTruthy();
  });
});
