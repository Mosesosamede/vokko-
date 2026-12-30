import {Injectable} from '@angular/core';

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
      this.runWebAnim(
        ripple,
        [
          {transform: 'scale(0.6)', opacity: 0.55},
          {transform: 'scale(1.55)', opacity: 0},
        ],
        440,
      );
    }

    if (indicator) {
      this.runWebAnim(
        indicator,
        [
          {transform: 'scaleX(0.2)', opacity: 0.4},
          {transform: 'scaleX(1.18)', opacity: 0.78},
          {transform: 'scaleX(1)', opacity: 1},
        ],
        360,
      );
    }

    if (iconWrap) {
      switch (tab) {
        case 'home':
          this.runWebAnim(
            iconWrap,
            [
              {transform: 'translateY(2px) scale(0.78)'},
              {transform: 'translateY(-4px) scale(1.26)'},
              {transform: 'translateY(1px) scale(0.93)'},
              {transform: 'translateY(0) scale(1)'},
            ],
            460,
          );
          break;
        case 'services':
          this.runWebAnim(
            iconWrap,
            [
              {transform: 'scale(0.78)'},
              {transform: 'scale(1.22)'},
              {transform: 'scale(0.95)'},
              {transform: 'scale(1)'},
            ],
            440,
          );
          break;
        case 'bookings':
          this.runWebAnim(
            iconWrap,
            [
              {transform: 'scale(0.78) rotate(0deg)'},
              {transform: 'scale(1.24) rotate(-10deg)'},
              {transform: 'scale(0.94) rotate(5deg)'},
              {transform: 'scale(1) rotate(0deg)'},
            ],
            460,
          );
          break;
        case 'notifications':
        case 'activity':
          this.runWebAnim(
            iconWrap,
            [
              {transform: 'scale(0.8)'},
              {transform: 'scale(1.3)'},
              {transform: 'scale(0.94)'},
              {transform: 'scale(1.14)'},
              {transform: 'scale(1)'},
            ],
            500,
          );
          if (badge) {
            this.runWebAnim(
              badge,
              [
                {transform: 'translateY(0) scale(0.8)'},
                {transform: 'translateY(-3px) scale(1.38)'},
                {transform: 'translateY(0) scale(1)'},
              ],
              440,
            );
          }
          break;
        case 'wallet':
          this.runWebAnim(
            iconWrap,
            [
              {transform: 'scale(0.78) rotate(0deg)'},
              {transform: 'scale(1.24) rotate(8deg)'},
              {transform: 'scale(0.94) rotate(-4deg)'},
              {transform: 'scale(1) rotate(0deg)'},
            ],
            460,
          );
          break;
        case 'profile':
          this.runWebAnim(
            iconWrap,
            [
              {transform: 'scale(0.8)'},
              {transform: 'scale(1.26)'},
              {transform: 'scale(0.94)'},
              {transform: 'scale(1)'},
            ],
            460,
          );
          break;
      }
    }
  }

  private runWebAnim(el: HTMLElement, keyframes: Keyframe[], duration: number): void {
    if (typeof el.animate !== 'function') return;
    el.animate(keyframes, {duration, easing: 'ease-out'});
  }
}
