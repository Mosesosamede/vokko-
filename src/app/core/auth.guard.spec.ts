import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter} from '@angular/router';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {authGuard, guestGuard} from './auth.guard';
import {VokkoStore} from './vokko-store';

describe('authGuard and guestGuard', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  function setupGuard(hasLiveSession: boolean) {
    const initializeSession = vi.fn().mockResolvedValue(undefined);
    const isAuthenticated = signal(false);
    const syncCustomerSessionData = vi.fn().mockResolvedValue(undefined);

    const mockStore = {
      customerApi: {
        initializeSession,
        hasLiveSession: () => hasLiveSession,
      },
      isAuthenticated,
      syncCustomerSessionData,
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {provide: VokkoStore, useValue: mockStore},
      ],
    });

    const router = TestBed.inject(Router);
    return {router, initializeSession, isAuthenticated, syncCustomerSessionData};
  }

  it('awaits initializeSession and redirects unauthenticated users with returnUrl', async () => {
    const {router, initializeSession} = setupGuard(false);

    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {url: '/profile/addresses'} as RouterStateSnapshot),
    );

    expect(initializeSession).toHaveBeenCalledTimes(1);
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fprofile%2Faddresses');
  });

  it('does not attach returnUrl for auth or root routes', async () => {
    const {router} = setupGuard(false);

    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {url: '/login'} as RouterStateSnapshot),
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('allows authenticated users through and syncs store auth state', async () => {
    const {initializeSession, isAuthenticated, syncCustomerSessionData} = setupGuard(true);

    const result = await TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {url: '/profile/addresses'} as RouterStateSnapshot),
    );

    expect(initializeSession).toHaveBeenCalledTimes(1);
    expect(result).toBe(true);
    expect(isAuthenticated()).toBe(true);
    expect(syncCustomerSessionData).toHaveBeenCalledTimes(1);
  });

  it('redirects authenticated users away from guest routes to home', async () => {
    const {router, initializeSession} = setupGuard(true);

    const result = await TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {url: '/login'} as RouterStateSnapshot),
    );

    expect(initializeSession).toHaveBeenCalledTimes(1);
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });
});
