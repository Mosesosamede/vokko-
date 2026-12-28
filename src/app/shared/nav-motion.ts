import {Injectable} from '@angular/core';
import {animate} from 'motion';

export type NavTabKey =
  | 'home'
  | 'services'
  | 'bookings'
  | 'notifications'
  | 'activity'
  | 'wallet'
  | 'profile';

export type NavSurface = 'bottom' | 'top';

@Injectable({providedIn: 'root'})
export class NavMotion {
  private readonly pending = new Map<NavSurface, {tab: NavTabKey; at: number}>();

  markTriggered(tab: NavTabKey, surface: NavSurface): void {
    this.pending.set(surface, {tab, at: Date.now()});
  }

  consumeIfRecent(tab: NavTabKey, surface: NavSurface): boolean {
    const entry = this.pending.get(surface);
    if (!entry || entry.tab !== tab) return false;
    this.pending.delete(surface);
    return Date.now() - entry.at < 900;
  }

  playTabSpring(tab: NavTabKey, anchor: HTMLElement | null): void {
    if (!anchor || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const iconWrap = anchor.querySelector<HTMLElement>('.ig-icon-wrap');
    const ripple = anchor.querySelector<HTMLElement>('.ig-ripple');
    const badge = anchor.querySelector<HTMLElement>('.ig-badge');
    const indicator = anchor.querySelector<HTMLElement>('.ig-indicator');

    if (ripple) {
      animate(
        ripple,
        {scale: [0.6, 1.55], opacity: [0.55, 0]},
        {duration: 0.44, ease: 'easeOut'},
      );
    }

    if (indicator) {
      animate(
        indicator,
        {scaleX: [0.2, 1.18, 1], opacity: [0.4, 1]},
        {duration: 0.36, ease: 'easeOut'},
      );
    }

    if (iconWrap) {
      switch (tab) {
        case 'home':
          animate(
            iconWrap,
            {scale: [0.78, 1.26, 0.93, 1], y: [2, -4, 1, 0]},
            {duration: 0.46, ease: 'easeOut'},
          );
          break;
        case 'services':
          animate(
            iconWrap,
            {scale: [0.78, 1.22, 0.95, 1]},
            {duration: 0.44, ease: 'easeOut'},
          );
          break;
        case 'bookings':
          animate(
            iconWrap,
            {scale: [0.78, 1.24, 0.94, 1], rotate: [0, -10, 5, 0]},
            {duration: 0.46, ease: 'easeOut'},
          );
          break;
        case 'notifications':
        case 'activity':
          animate(
            iconWrap,
            {scale: [0.8, 1.3, 0.94, 1.14, 1]},
            {duration: 0.5, ease: 'easeOut'},
          );
          if (badge) {
            animate(
              badge,
              {scale: [0.8, 1.38, 1], y: [0, -3, 0]},
              {duration: 0.44, ease: 'easeOut'},
            );
          }
          break;
        case 'wallet':
          animate(
            iconWrap,
            {scale: [0.78, 1.24, 0.94, 1], rotate: [0, 8, -4, 0]},
            {duration: 0.46, ease: 'easeOut'},
          );
          break;
        case 'profile':
          animate(
            iconWrap,
            {scale: [0.8, 1.26, 0.94, 1]},
            {duration: 0.46, ease: 'easeOut'},
          );
          break;
      }
    }
  }
}
