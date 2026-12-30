import {inject, Injectable, signal} from '@angular/core';
import {GETNotificationsFirebaseConfigResponse} from './customer-api.models';
import {CustomerApiService, formatApiErrorMessage} from './customer-api.service';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export type PushRegistrationState =
  | 'idle'
  | 'registering'
  | 'registered'
  | 'not_configured'
  | 'permission_denied'
  | 'unsupported'
  | 'error';

const FCM_TOKEN_STORAGE_KEY = 'vokko_fcm_device_token';

interface RuntimePushGlobal {
  __vokkoAcquirePushToken?: (
    config: GETNotificationsFirebaseConfigResponse,
  ) => Promise<string | null>;
}

@Injectable({providedIn: 'root'})
export class PushNotificationsService {
  private readonly api = inject(CustomerApiService);

  readonly config = signal<GETNotificationsFirebaseConfigResponse | null>(null);
  readonly configStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly permission = signal<PushPermissionState>(this.readBrowserPermission());
  readonly registrationStatus = signal<PushRegistrationState>(this.initialRegistrationState());
  readonly registeredToken = signal<string | null>(this.readStoredToken());
  readonly statusMessage = signal<string | null>(null);
  readonly busy = signal(false);

  private readBrowserPermission(): PushPermissionState {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return window.Notification.permission as PushPermissionState;
  }

  private readStoredToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const value = localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
      return value && value.trim() ? value.trim() : null;
    } catch {
      return null;
    }
  }

  private persistToken(token: string | null): void {
    this.registeredToken.set(token);
    if (typeof localStorage === 'undefined') return;
    try {
      if (token) {
        localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
      } else {
        localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  private initialRegistrationState(): PushRegistrationState {
    const perm = this.readBrowserPermission();
    if (perm === 'unsupported') return 'unsupported';
    if (perm === 'denied') return 'permission_denied';
    return this.readStoredToken() ? 'registered' : 'idle';
  }

  private hasCompleteFirebaseClientConfig(
    cfg: GETNotificationsFirebaseConfigResponse | null,
  ): boolean {
    if (!cfg || cfg.serverPushStatus !== 'configured') return false;
    return Boolean(
      cfg.apiKey &&
        cfg.projectId &&
        cfg.messagingSenderId &&
        cfg.appId &&
        cfg.vapidKey &&
        cfg.serviceWorkerPath,
    );
  }

  async loadConfig(force = false): Promise<GETNotificationsFirebaseConfigResponse | null> {
    if (!force && this.config() && this.configStatus() === 'ready') {
      return this.config();
    }
    this.configStatus.set('loading');
    try {
      const cfg = await this.api.getFirebaseNotificationConfig();
      this.config.set(cfg);
      this.configStatus.set('ready');
      if (!this.hasCompleteFirebaseClientConfig(cfg)) {
        this.registrationStatus.set('not_configured');
        this.statusMessage.set(
          'Push notifications are not configured on the backend server yet.',
        );
      }
      return cfg;
    } catch (err: unknown) {
      this.configStatus.set('error');
      this.statusMessage.set(
        formatApiErrorMessage(err, 'Could not fetch push notification configuration.'),
      );
      return null;
    }
  }

  async requestPermissionAndRegister(): Promise<{
    ok: boolean;
    state: PushRegistrationState;
    message: string;
  }> {
    this.permission.set(this.readBrowserPermission());
    if (this.permission() === 'unsupported') {
      const msg = 'Push notifications are not supported by this browser.';
      this.registrationStatus.set('unsupported');
      this.statusMessage.set(msg);
      return {ok: false, state: 'unsupported', message: msg};
    }

    if (!this.api.hasLiveSession()) {
      const msg = 'Please sign in before enabling device notifications.';
      this.registrationStatus.set('error');
      this.statusMessage.set(msg);
      return {ok: false, state: 'error', message: msg};
    }

    this.busy.set(true);
    this.registrationStatus.set('registering');
    try {
      const cfg = await this.loadConfig(true);
      if (!this.hasCompleteFirebaseClientConfig(cfg) || !cfg) {
        const msg =
          'Push notifications are not configured on the server yet (missing public FCM web config).';
        this.registrationStatus.set('not_configured');
        this.statusMessage.set(msg);
        return {ok: false, state: 'not_configured', message: msg};
      }

      const result = await window.Notification.requestPermission();
      this.permission.set(result as PushPermissionState);

      if (result === 'denied') {
        const msg =
          'Notification permission was denied. Enable notifications for this site in your browser settings.';
        this.registrationStatus.set('permission_denied');
        this.statusMessage.set(msg);
        return {ok: false, state: 'permission_denied', message: msg};
      }

      if (result !== 'granted') {
        const msg = 'Notification permission prompt was dismissed.';
        this.registrationStatus.set('idle');
        this.statusMessage.set(msg);
        return {ok: false, state: 'idle', message: msg};
      }

      const token = await this.acquireBrowserFcmToken(cfg);
      if (!token) {
        const msg = `Notification permission granted, but Firebase Messaging web SDK / service worker (${cfg.serviceWorkerPath}) is not active in this build yet.`;
        this.registrationStatus.set('not_configured');
        this.statusMessage.set(msg);
        return {ok: false, state: 'not_configured', message: msg};
      }

      return await this.registerDeviceToken(token);
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(err, 'Could not enable push notifications.');
      this.registrationStatus.set('error');
      this.statusMessage.set(msg);
      return {ok: false, state: 'error', message: msg};
    } finally {
      this.busy.set(false);
    }
  }

  async syncTokenIfGranted(): Promise<void> {
    if (!this.api.hasLiveSession()) return;
    const perm = this.readBrowserPermission();
    this.permission.set(perm);
    if (perm !== 'granted') {
      if (perm === 'denied') {
        this.registrationStatus.set('permission_denied');
      }
      return;
    }

    const cfg = await this.loadConfig();
    if (!this.hasCompleteFirebaseClientConfig(cfg) || !cfg) {
      return;
    }

    const token = await this.acquireBrowserFcmToken(cfg);
    if (!token) return;

    if (token !== this.registeredToken()) {
      await this.registerDeviceToken(token);
    }
  }

  async registerDeviceToken(deviceToken: string): Promise<{
    ok: boolean;
    state: PushRegistrationState;
    message: string;
  }> {
    const cleanToken = deviceToken.trim();
    if (!cleanToken) {
      const msg = 'A valid FCM device token is required.';
      this.registrationStatus.set('error');
      this.statusMessage.set(msg);
      return {ok: false, state: 'error', message: msg};
    }
    if (!this.api.hasLiveSession()) {
      const msg = 'Please sign in before registering your device token.';
      this.registrationStatus.set('error');
      this.statusMessage.set(msg);
      return {ok: false, state: 'error', message: msg};
    }

    this.busy.set(true);
    this.registrationStatus.set('registering');
    try {
      await this.api.registerNotificationDevice({
        deviceToken: cleanToken,
        platform: 'web',
        appType: 'customer',
      });
      this.persistToken(cleanToken);
      const msg = 'Push notifications are active for this browser.';
      this.registrationStatus.set('registered');
      this.statusMessage.set(msg);
      return {ok: true, state: 'registered', message: msg};
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(err, 'Unable to register device for push notifications.');
      this.registrationStatus.set('error');
      this.statusMessage.set(msg);
      return {ok: false, state: 'error', message: msg};
    } finally {
      this.busy.set(false);
    }
  }

  async removeDeviceToken(): Promise<{ok: boolean; message?: string}> {
    const token = this.registeredToken() ?? this.readStoredToken();
    if (!token) {
      this.persistToken(null);
      if (this.permission() === 'denied') {
        this.registrationStatus.set('permission_denied');
      } else {
        this.registrationStatus.set('idle');
      }
      return {ok: true};
    }

    this.busy.set(true);
    try {
      if (this.api.hasLiveSession()) {
        await this.api.removeNotificationDevice({deviceToken: token});
      }
      this.persistToken(null);
      this.registrationStatus.set(
        this.permission() === 'denied' ? 'permission_denied' : 'idle',
      );
      this.statusMessage.set('Push notifications disabled on this device.');
      return {ok: true};
    } catch (err: unknown) {
      const msg = formatApiErrorMessage(
        err,
        'Could not remove this device from push notifications.',
      );
      this.statusMessage.set(msg);
      return {ok: false, message: msg};
    } finally {
      this.busy.set(false);
    }
  }

  private async acquireBrowserFcmToken(
    cfg: GETNotificationsFirebaseConfigResponse,
  ): Promise<string | null> {
    const runtime = globalThis as RuntimePushGlobal;
    if (typeof runtime.__vokkoAcquirePushToken === 'function') {
      const token = await runtime.__vokkoAcquirePushToken(cfg).catch(() => null);
      if (token && token.trim()) {
        return token.trim();
      }
    }
    return null;
  }
}
