import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {VokkoStore} from './vokko-store';

export const authGuard: CanActivateFn = () => {
  const store = inject(VokkoStore);
  const router = inject(Router);
  if (store.isAuthenticated() && store.customerApi.hasLiveSession()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const store = inject(VokkoStore);
  const router = inject(Router);
  if (store.isAuthenticated() && store.customerApi.hasLiveSession()) {
    return router.createUrlTree(['/']);
  }
  return true;
};
