import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ActivatedRoute, provideRouter} from '@angular/router';
import {describe, it, expect, beforeEach, afterEach} from 'vitest';
import {ForgotPasswordPage} from './forgot-password-page';
import {environment} from '../../../environments/environment';

describe('ForgotPasswordPage', () => {
  let fixture: ComponentFixture<ForgotPasswordPage>;
  let component: ForgotPasswordPage;
  let httpMock: HttpTestingController;
  const authUrl = `${environment.vokkoApiBaseUrl}/auth`;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ForgotPasswordPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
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

    fixture = TestBed.createComponent(ForgotPasswordPage);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('initializes with email query param prefilled', () => {
    expect(component.form.controls.email.value).toBe('test@example.com');
    expect(component.submitted()).toBe(false);
  });

  it('submits forgot password and renders check email confirmation upon success', async () => {
    component.form.controls.email.setValue('user@example.com');
    const submitPromise = component.submit();

    const req = httpMock.expectOne(authUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      action: 'forgot_password',
      email: 'user@example.com',
    });

    req.flush({
      success: true,
      data: {},
    });

    await submitPromise;
    fixture.detectChanges();

    expect(component.submitted()).toBe(true);
    expect(component.submittedEmail()).toBe('user@example.com');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Check your email');
    expect(compiled.textContent).toContain('user@example.com');
  });

  it('displays user-friendly error message when request fails', async () => {
    component.form.controls.email.setValue('invalid-email@fail.com');
    const submitPromise = component.submit();

    const req = httpMock.expectOne(authUrl);
    req.flush(
      {
        success: false,
        error: {message: 'A valid email address is required.'},
      },
      {status: 400, statusText: 'Bad Request'},
    );

    await submitPromise;
    fixture.detectChanges();

    expect(component.submitted()).toBe(false);
    expect(component.errorMessage()).toBeTruthy();
  });
});
