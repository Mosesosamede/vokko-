import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {VokkoStore} from './vokko-store';

export const authGuard: CanActivateFn = async () => {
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
