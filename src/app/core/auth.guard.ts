import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {VokkoStore} from './vokko-store';

const SKIP_RETURN_PATHS = new Set([
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/onboarding',
  '/splash',
]);

export const authGuard: CanActivateFn = async (_route, state) => {
  const store = inject(VokkoStore);
  const router = inject(Router);
  await store.customerApi.initializeSession();

  if (store.customerApi.hasLiveSession()) {
    if (!store.isAuthenticated()) {
      store.isAuthenticated.set(true);
      void store.syncCustomerSessionData();
    }
    return true;
  }

  const targetUrl = (state.url ?? '').trim();
  const basePath = targetUrl.split('?')[0].split('#')[0];
  if (
    targetUrl.startsWith('/') &&
    !targetUrl.startsWith('//') &&
    !SKIP_RETURN_PATHS.has(basePath)
  ) {
    return router.createUrlTree(['/login'], {queryParams: {returnUrl: targetUrl}});
  }
  return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = async () => {
  const store = inject(VokkoStore);
  const router = inject(Router);
  await store.customerApi.initializeSession();
  if (store.customerApi.hasLiveSession()) {
    return router.createUrlTree(['/']);
  }
  return true;
};
