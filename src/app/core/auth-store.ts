import {computed, inject, Injectable, signal} from '@angular/core';
import {
  CreateAddressDto,
  CustomerAddressRow,
  CustomerRegisterDto,
  GETCustomerProfileResponse,
  LoginDto,
  UpdateAddressDto,
  UpdateCustomerProfileDto,
} from './customer-api.models';
import {CustomerApiService, formatApiErrorMessage} from './customer-api.service';
import {ActivityNotification, CustomerProfile, SavedAddress} from './models';
import {PushNotificationsService} from './push-notifications.service';

export const PROFILE_STORAGE_KEY = 'blimi_customer_profile_v1';
export const ACTIVE_ADDRESS_STORAGE_KEY = 'vokko_active_address_id_v1';

export function createEmptyProfile(): CustomerProfile {
  return {
    fullName: '',
    firstName: '',
    lastName: '',
    displayName: '',
    initials: 'VK',
    email: '',
    phone: '',
    notifications: {
      bookingUpdates: true,
      newOffers: true,
      paymentReceipts: true,
      promotions: false,
    },
  };
}

@Injectable({providedIn: 'root'})
export class AuthStore {
  readonly customerApi = inject(CustomerApiService);
  readonly pushNotifications = inject(PushNotificationsService);

  readonly isAuthenticated = signal<boolean>(false);
  readonly profile = signal<CustomerProfile>(createEmptyProfile());
  readonly addresses = signal<SavedAddress[]>([]);
  readonly activeAddressId = signal<string>('');
  readonly notifications = signal<ActivityNotification[]>([]);

  readonly profileStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly profileError = signal<string | null>(null);
  readonly addressesStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly addressesError = signal<string | null>(null);
  readonly notificationsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly notificationsError = signal<string | null>(null);

  private addressSeq = 0;

  readonly activeAddress = computed<SavedAddress | undefined>(() => {
    const list = this.addresses();
    return (
      list.find((a) => a.id === this.activeAddressId()) ??
      list.find((a) => a.isDefault) ??
      list[0]
    );
  });

  readonly unreadNotificationCount = computed(
    () => this.notifications().filter((n) => !n.read).length,
  );

  restoreFromStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as Partial<CustomerProfile>;
        if (parsed && typeof parsed === 'object') {
          this.profile.update((curr) => ({
            ...curr,
            ...parsed,
            notifications: {
              ...curr.notifications,
              ...(parsed.notifications ?? {}),
            },
          }));
        }
      }
      const rawActiveAddress = localStorage.getItem(ACTIVE_ADDRESS_STORAGE_KEY);
      if (rawActiveAddress) {
        this.activeAddressId.set(rawActiveAddress);
      }
    } catch {
      // Ignore storage errors
    }
  }

  persistToStorage(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      if (this.activeAddressId()) {
        localStorage.setItem(ACTIVE_ADDRESS_STORAGE_KEY, this.activeAddressId());
      } else {
        localStorage.removeItem(ACTIVE_ADDRESS_STORAGE_KEY);
      }
      const prof = this.profile();
      if (
        this.isAuthenticated() &&
        (prof.email || prof.fullName || prof.phone || prof.displayName || prof.firstName)
      ) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(prof));
      }
    } catch {
      // Ignore storage errors
    }
  }

  reset(): void {
    this.isAuthenticated.set(false);
    this.profile.set(createEmptyProfile());
    this.addresses.set([]);
    this.activeAddressId.set('');
    this.notifications.set([]);
    this.profileStatus.set('idle');
    this.profileError.set(null);
    this.addressesStatus.set('idle');
    this.addressesError.set(null);
    this.notificationsStatus.set('idle');
    this.notificationsError.set(null);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        localStorage.removeItem(ACTIVE_ADDRESS_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  loginLocal(emailOrPhone: string): void {
    this.isAuthenticated.set(true);
    if (emailOrPhone.includes('@')) {
      this.profile.update((p) => ({...p, email: emailOrPhone}));
    }
    this.persistToStorage();
  }

  registerLocal(fullName: string, email: string, phone: string): void {
    const parts = fullName.trim().split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase();
    this.profile.update((p) => ({
      ...p,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      initials,
    }));
    this.isAuthenticated.set(true);
    this.persistToStorage();
  }

  async loginWithCustomerApi(
    dto: LoginDto,
    onAuthenticated?: () => Promise<void>,
  ): Promise<{ok: boolean; error?: string}> {
    try {
      const res = await this.customerApi.login(dto);
      this.isAuthenticated.set(true);
      const user = res.user;
      const userEmail = typeof user.email === 'string' ? user.email : dto.email;

      this.profile.update((curr) => {
        const firstName = user.firstName || curr.firstName || '';
        const lastName = user.lastName || curr.lastName || '';
        const displayName = user.displayName || curr.displayName || '';
        const fullName =
          user.fullName ||
          [firstName, lastName].filter(Boolean).join(' ') ||
          displayName ||
          curr.fullName ||
          '';
        const phone = user.phone || curr.phone || '';
        const parts = fullName.trim().split(/\s+/).filter(Boolean);
        const initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : fullName.slice(0, 2).toUpperCase() || curr.initials || 'VK';

        return {
          ...curr,
          email: userEmail,
          firstName: firstName || curr.firstName,
          lastName: lastName || curr.lastName,
          displayName: displayName || curr.displayName,
          fullName: fullName || curr.fullName,
          phone: phone || curr.phone,
          initials: initials || 'VK',
        };
      });

      if (onAuthenticated) {
        await onAuthenticated();
      }
      this.persistToStorage();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Invalid email or password.')};
    }
  }

  async registerWithCustomerApi(
    dto: CustomerRegisterDto,
    onAuthenticated?: () => void,
  ): Promise<{ok: boolean; emailVerificationRequired?: boolean; error?: string}> {
    try {
      const res = await this.customerApi.register(dto);
      const cleanFirst = dto.first_name.trim();
      const cleanLast = dto.last_name.trim();
      const cleanDisplay = (dto.display_name ?? '').trim();
      const localFullName = [cleanFirst, cleanLast].filter(Boolean).join(' ') || cleanDisplay;
      const cleanPhone = (dto.phone ?? '').trim();

      const parts = localFullName.trim().split(/\s+/).filter(Boolean);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : localFullName.slice(0, 2).toUpperCase() || 'VK';

      this.profile.update((p) => ({
        ...p,
        firstName: cleanFirst,
        lastName: cleanLast,
        displayName: cleanDisplay || p.displayName || localFullName,
        fullName: localFullName,
        email: dto.email.trim(),
        phone: cleanPhone,
        initials: initials || 'VK',
      }));
      const hasSession = this.customerApi.hasLiveSession();
      this.isAuthenticated.set(hasSession);
      if (hasSession) {
        this.persistToStorage();
        onAuthenticated?.();
      }

      return {
        ok: true,
        emailVerificationRequired: res.emailVerificationRequired,
      };
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Could not create account.')};
    }
  }

  async verifyEmailWithCustomerApi(
    email: string,
    token: string,
    onAuthenticated?: () => void,
  ): Promise<{ok: boolean; error?: string}> {
    try {
      await this.customerApi.verifyEmail({email, token});
      if (this.customerApi.hasLiveSession()) {
        this.isAuthenticated.set(true);
        onAuthenticated?.();
      }
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Invalid verification token.')};
    }
  }

  async resendVerificationEmailWithCustomerApi(
    email: string,
  ): Promise<{ok: boolean; message?: string; error?: string}> {
    try {
      const res = await this.customerApi.resendSignupEmail(email);
      return {ok: true, message: res.message};
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Could not resend verification email.'),
      };
    }
  }

  async verifyPhoneWithCustomerApi(
    phone: string,
    token: string,
  ): Promise<{ok: boolean; error?: string}> {
    try {
      await this.customerApi.verifyPhone({phone, token});
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Invalid phone verification code.')};
    }
  }

  async forgotPasswordWithCustomerApi(
    email: string,
  ): Promise<{ok: boolean; message?: string; error?: string}> {
    try {
      const res = await this.customerApi.forgotPassword({email});
      return {
        ok: true,
        message: res.message || 'Password reset instructions have been sent to your email.',
      };
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to send reset instructions.')};
    }
  }

  async resetPasswordWithCustomerApi(
    newPassword: string,
  ): Promise<{ok: boolean; error?: string}> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Sign in with your blimi account to reset password.'};
    }
    try {
      await this.customerApi.resetPassword({newPassword});
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to update password.')};
    }
  }

  hasValidCoordinates(
    address: SavedAddress | undefined,
  ): address is SavedAddress & {latitude: number; longitude: number} {
    return (
      !!address &&
      typeof address.latitude === 'number' &&
      Number.isFinite(address.latitude) &&
      address.latitude >= -90 &&
      address.latitude <= 90 &&
      typeof address.longitude === 'number' &&
      Number.isFinite(address.longitude) &&
      address.longitude >= -180 &&
      address.longitude <= 180
    );
  }

  buildFallbackAddress(): SavedAddress {
    return (
      this.activeAddress() ?? {
        id: 'addr-order',
        label: 'Other',
        street: 'Service location',
        area: '',
        city: '',
        instructions: '',
        isDefault: false,
      }
    );
  }

  mapBackendAddress(row: CustomerAddressRow): SavedAddress {
    const rawLabel = String(row.label ?? 'Other').toLowerCase();
    const label: SavedAddress['label'] =
      rawLabel === 'home' ? 'Home' : rawLabel === 'work' || rawLabel === 'office' ? 'Work' : 'Other';
    const addressLine = String(
      row.address_line ?? row.formatted_address ?? row.formattedAddress ?? row.street ?? '',
    );
    const parts = addressLine
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const street = String(row.street ?? parts[0] ?? addressLine);
    const area = String(parts[1] ?? row.city ?? '');
    const city = String(row.city ?? (parts.length > 2 ? parts[parts.length - 1] : '') ?? '');
    const parsedLat =
      row.latitude !== null && row.latitude !== undefined && row.latitude !== ''
        ? Number(row.latitude)
        : Number.NaN;
    const parsedLng =
      row.longitude !== null && row.longitude !== undefined && row.longitude !== ''
        ? Number(row.longitude)
        : Number.NaN;
    return {
      id: row.id || row.$id,
      backendAddressId: row.id || row.$id,
      label,
      street,
      area,
      city,
      state: row.state ? String(row.state) : undefined,
      country: row.country ? String(row.country) : 'Nigeria',
      instructions: String(
        row.delivery_instructions ?? row.deliveryInstructions ?? row.landmark ?? '',
      ),
      isDefault: Boolean(row.is_default ?? row.isDefault),
      formattedAddress: addressLine,
      recipientName: row.recipient_name ? String(row.recipient_name) : undefined,
      recipientPhone: row.recipient_phone ? String(row.recipient_phone) : undefined,
      latitude: Number.isFinite(parsedLat) ? parsedLat : undefined,
      longitude: Number.isFinite(parsedLng) ? parsedLng : undefined,
      landmark: typeof row.landmark === 'string' ? row.landmark : undefined,
      geocodingStatus: row.geocoding_status,
      geocodedAt: row.geocoded_at ?? null,
    };
  }

  applyBackendProfile(
    rawProfileValue: unknown,
    me?: {email?: unknown; phone?: string | null},
  ): void {
    const rawProfile = (rawProfileValue ?? {}) as Record<string, unknown>;
    const p = (
      rawProfile['data'] && typeof rawProfile['data'] === 'object'
        ? rawProfile['data']
        : rawProfile['profile'] && typeof rawProfile['profile'] === 'object'
          ? rawProfile['profile']
          : rawProfile
    ) as GETCustomerProfileResponse;

    const meEmail = me && typeof me.email === 'string' ? me.email : undefined;
    const current = this.profile();
    const authUser = this.customerApi.authUser();
    const firstName = p.first_name || current.firstName || authUser?.firstName || '';
    const lastName = p.last_name || current.lastName || authUser?.lastName || '';
    const displayName = p.display_name || current.displayName || authUser?.displayName || '';
    const fullName = String(
      p.full_name ||
        [firstName, lastName].filter(Boolean).join(' ') ||
        displayName ||
        current.fullName ||
        '',
    ).trim();

    const parts = fullName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase() || current.initials || 'VK';

    this.profile.update((curr) => ({
      ...curr,
      firstName: firstName || curr.firstName,
      lastName: lastName || curr.lastName,
      displayName: displayName || curr.displayName,
      fullName: fullName || curr.fullName,
      initials: initials || curr.initials || 'VK',
      email: p.email || meEmail || curr.email,
      phone: p.phone || me?.phone || curr.phone,
      photoUrl: p.profile_url ?? p.avatar_url ?? curr.photoUrl,
    }));
  }

  applyBackendAddresses(
    rows: CustomerAddressRow[],
    onResolvedAddress?: (addressId: string) => void,
  ): void {
    const mapped = rows.map((row) => this.mapBackendAddress(row));
    this.addresses.set(mapped);
    const currentActiveId = this.activeAddressId();
    const stillValid = currentActiveId
      ? mapped.find((a) => a.id === currentActiveId)
      : undefined;
    const resolved = stillValid ?? mapped.find((a) => a.isDefault) ?? mapped[0];
    if (resolved) {
      this.activeAddressId.set(resolved.id);
      onResolvedAddress?.(resolved.id);
    } else {
      this.activeAddressId.set('');
    }
  }

  applyBackendNotifications(
    rows: {
      id: string;
      category?: string;
      title?: string;
      body?: string;
      message?: string;
      created_at?: string;
      is_read?: boolean;
      read?: boolean;
      action_url?: string;
    }[],
  ): void {
    const liveNotifs: ActivityNotification[] = rows.map((n) => ({
      id: n.id,
      category:
        n.category === 'offers' || n.category === 'payments' || n.category === 'bookings'
          ? n.category
          : 'updates',
      title: String(n.title ?? 'Update'),
      description: String(n.body ?? n.message ?? ''),
      timestamp: n.created_at ? n.created_at.slice(0, 10) : '',
      read: Boolean(n.is_read ?? n.read),
      route: n.action_url || '/bookings',
    }));
    this.notifications.set(liveNotifs);
  }

  async refreshProfile(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.profileStatus.set('loading');
    this.profileError.set(null);
    try {
      const [meRes, profileRes] = await Promise.allSettled([
        this.customerApi.me(),
        this.customerApi.getProfile(),
      ]);
      if (profileRes.status === 'fulfilled') {
        this.applyBackendProfile(
          profileRes.value,
          meRes.status === 'fulfilled' ? meRes.value : undefined,
        );
        this.profileStatus.set('ready');
      } else {
        this.profileStatus.set('error');
        this.profileError.set(
          formatApiErrorMessage(profileRes.reason, 'Could not load your profile.'),
        );
      }
    } catch (err: unknown) {
      this.profileStatus.set('error');
      this.profileError.set(formatApiErrorMessage(err, 'Could not load your profile.'));
    }
  }

  async refreshAddresses(onResolvedAddress?: (addressId: string) => void): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.addressesStatus.set('loading');
    this.addressesError.set(null);
    try {
      const rows = await this.customerApi.listAddresses();
      this.applyBackendAddresses(rows, onResolvedAddress);
      this.addressesStatus.set('ready');
      this.persistToStorage();
    } catch (err: unknown) {
      this.addressesStatus.set('error');
      this.addressesError.set(formatApiErrorMessage(err, 'Could not load saved addresses.'));
    }
  }

  async refreshNotifications(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.notificationsStatus.set('loading');
    this.notificationsError.set(null);
    try {
      const rows = await this.customerApi.listNotifications();
      this.applyBackendNotifications(rows);
      this.notificationsStatus.set('ready');
    } catch (err: unknown) {
      this.notificationsStatus.set('error');
      this.notificationsError.set(formatApiErrorMessage(err, 'Could not load notifications.'));
    }
  }

  addAddress(addr: Omit<SavedAddress, 'id'>): SavedAddress {
    const created: SavedAddress = {
      ...addr,
      latitude: addr.latitude,
      longitude: addr.longitude,
      formattedAddress: addr.formattedAddress ?? `${addr.street}, ${addr.area}, ${addr.city}`,
      id: `addr-${Date.now()}-${++this.addressSeq}`,
    };
    this.addresses.update((list) => {
      const normalized = created.isDefault ? list.map((a) => ({...a, isDefault: false})) : list;
      return [...normalized, created];
    });
    if (created.isDefault) {
      this.activeAddressId.set(created.id);
    }
    this.persistToStorage();
    return created;
  }

  async addAddressWithCustomerApi(
    addr: Omit<SavedAddress, 'id'>,
  ): Promise<{ok: boolean; address: SavedAddress; error?: string}> {
    const addressLine = (
      addr.formattedAddress?.trim() ||
      [addr.street, addr.area].filter(Boolean).join(', ') ||
      addr.street
    ).trim();
    const prof = this.profile();
    const recipientName =
      addr.recipientName?.trim() ||
      prof.fullName?.trim() ||
      [prof.firstName, prof.lastName].filter(Boolean).join(' ').trim() ||
      prof.displayName?.trim() ||
      undefined;
    const recipientPhone = addr.recipientPhone?.trim() || prof.phone?.trim() || undefined;
    const hasCoords =
      typeof addr.latitude === 'number' &&
      Number.isFinite(addr.latitude) &&
      typeof addr.longitude === 'number' &&
      Number.isFinite(addr.longitude);

    const dto: CreateAddressDto = {
      label: addr.label,
      recipientName,
      recipientPhone,
      addressLine,
      formattedAddress: addressLine,
      street: addr.street,
      city: addr.city || undefined,
      state: addr.state || undefined,
      country: addr.country || 'Nigeria',
      latitude: hasCoords ? addr.latitude : null,
      longitude: hasCoords ? addr.longitude : null,
      landmark: (addr.landmark ?? addr.instructions ?? '').trim() || undefined,
      geocodingStatus: hasCoords ? 'verified' : 'unverified',
      isDefault: addr.isDefault,
    };
    try {
      const created = await this.customerApi.createAddress(dto);
      const mapped = this.mapBackendAddress(created);
      this.addresses.update((list) => [
        ...(mapped.isDefault ? list.map((a) => ({...a, isDefault: false})) : list),
        mapped,
      ]);
      if (mapped.isDefault || !this.activeAddressId()) {
        this.activeAddressId.set(mapped.id);
      }
      this.addressesStatus.set('ready');
      this.addressesError.set(null);
      this.persistToStorage();
      return {ok: true, address: mapped};
    } catch (err: unknown) {
      return {ok: false, address: {...addr, id: 'unsaved'}, error: formatApiErrorMessage(err)};
    }
  }

  updateAddress(updated: SavedAddress): void {
    this.addresses.update((list) =>
      list.map((a) => {
        if (a.id === updated.id) return updated;
        return updated.isDefault ? {...a, isDefault: false} : a;
      }),
    );
    if (updated.isDefault) {
      this.activeAddressId.set(updated.id);
    }
    this.persistToStorage();
  }

  async updateAddressWithCustomerApi(
    updated: SavedAddress,
  ): Promise<{ok: boolean; error?: string}> {
    const targetId = updated.backendAddressId || updated.id;
    if (!targetId) {
      return {
        ok: false,
        error:
          'This address is not linked to your account. Refresh your saved addresses and try again.',
      };
    }
    const addressLine = (
      updated.formattedAddress?.trim() ||
      [updated.street, updated.area].filter(Boolean).join(', ') ||
      updated.street
    ).trim();
    const hasCoords =
      typeof updated.latitude === 'number' &&
      Number.isFinite(updated.latitude) &&
      typeof updated.longitude === 'number' &&
      Number.isFinite(updated.longitude);
    const dto: UpdateAddressDto = {
      label: updated.label,
      recipientName: updated.recipientName?.trim() || undefined,
      recipientPhone: updated.recipientPhone?.trim() || undefined,
      addressLine,
      formattedAddress: addressLine,
      street: updated.street,
      city: updated.city || undefined,
      state: updated.state || undefined,
      country: updated.country || 'Nigeria',
      latitude: hasCoords ? updated.latitude : null,
      longitude: hasCoords ? updated.longitude : null,
      landmark: (updated.landmark ?? updated.instructions ?? '').trim() || undefined,
      geocodingStatus: hasCoords ? 'verified' : 'unverified',
      isDefault: updated.isDefault,
    };
    try {
      const saved = await this.customerApi.updateAddress(targetId, dto);
      this.updateAddress(this.mapBackendAddress(saved));
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  async deleteAddress(addressId: string): Promise<{ok: boolean; error?: string}> {
    const existing = this.addresses().find((a) => a.id === addressId);
    const targetId = existing?.backendAddressId || addressId;
    if (!targetId) {
      return {
        ok: false,
        error: 'This address is not linked to your account. Refresh and try again.',
      };
    }
    try {
      await this.customerApi.deleteAddress(targetId);
      this.addresses.update((list) => list.filter((a) => a.id !== addressId));
      if (this.activeAddressId() === addressId) {
        const fallback = this.addresses().find((a) => a.isDefault) ?? this.addresses()[0];
        this.activeAddressId.set(fallback?.id ?? '');
      }
      this.persistToStorage();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  async setDefaultAddress(addressId: string): Promise<{ok: boolean; error?: string}> {
    const target = this.addresses().find((a) => a.id === addressId);
    const targetId = target?.backendAddressId || addressId;
    if (!targetId) {
      return {
        ok: false,
        error: 'This address is not linked to your account. Refresh and try again.',
      };
    }
    try {
      await this.customerApi.updateAddress(targetId, {isDefault: true});
      this.addresses.update((list) => list.map((a) => ({...a, isDefault: a.id === addressId})));
      this.activeAddressId.set(addressId);
      this.persistToStorage();
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err)};
    }
  }

  async markNotificationRead(id: string): Promise<{ok: boolean; error?: string}> {
    if (this.customerApi.hasLiveSession()) {
      try {
        await this.customerApi.markNotificationRead(id);
      } catch (err: unknown) {
        return {
          ok: false,
          error: formatApiErrorMessage(err, 'Could not mark notification as read.'),
        };
      }
    }
    this.notifications.update((list) => list.map((n) => (n.id === id ? {...n, read: true} : n)));
    this.persistToStorage();
    return {ok: true};
  }

  async markAllNotificationsRead(): Promise<{ok: boolean; error?: string}> {
    const unreadIds = this.notifications()
      .filter((n) => !n.read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return {ok: true};

    if (this.customerApi.hasLiveSession()) {
      const results = await Promise.allSettled(
        unreadIds.map((id) => this.customerApi.markNotificationRead(id).then(() => id)),
      );
      const succeededIds = new Set<string>();
      for (const r of results) {
        if (r.status === 'fulfilled') {
          succeededIds.add(r.value);
        }
      }
      if (succeededIds.size > 0) {
        this.notifications.update((list) =>
          list.map((n) => (succeededIds.has(n.id) ? {...n, read: true} : n)),
        );
        this.persistToStorage();
      }
      if (succeededIds.size < unreadIds.length) {
        return {
          ok: false,
          error: 'Some notifications could not be marked as read. Please retry.',
        };
      }
      return {ok: true};
    }

    this.notifications.update((list) => list.map((n) => ({...n, read: true})));
    this.persistToStorage();
    return {ok: true};
  }

  updateProfile(patch: Partial<CustomerProfile>): void {
    this.profile.update((p) => {
      const next = {...p, ...patch};
      const firstName = next.firstName?.trim() || '';
      const lastName = next.lastName?.trim() || '';
      const displayName = next.displayName?.trim() || '';
      const fullName =
        next.fullName?.trim() ||
        [firstName, lastName].filter(Boolean).join(' ') ||
        displayName ||
        '';
      next.fullName = fullName;
      const parts = fullName.trim().split(/\s+/).filter(Boolean);
      next.initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : fullName.slice(0, 2).toUpperCase() || next.initials || 'VK';
      return next;
    });
    this.persistToStorage();
  }

  async updateProfileWithCustomerApi(
    patch: Partial<CustomerProfile>,
  ): Promise<{ok: boolean; error?: string}> {
    await this.customerApi.initializeSession();
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to update your profile.'};
    }
    const current = this.profile();
    const firstName = (patch.firstName ?? current.firstName ?? '').trim();
    const lastName = (patch.lastName ?? current.lastName ?? '').trim();
    const displayName = (patch.displayName ?? current.displayName ?? '').trim();
    const fullName = (
      patch.fullName ??
      current.fullName ??
      ([firstName, lastName].filter(Boolean).join(' ') || displayName)
    ).trim();
    const phone = (patch.phone ?? current.phone ?? '').trim();
    const email = (patch.email ?? current.email ?? '').trim();
    const safePhotoUrl =
      patch.photoUrl && patch.photoUrl.startsWith('https://') ? patch.photoUrl : undefined;

    const dto: UpdateCustomerProfileDto = {
      first_name: firstName || undefined,
      last_name: lastName || undefined,
      display_name: displayName || fullName || undefined,
      phone: patch.phone !== undefined ? phone : undefined,
      email: email || undefined,
      profile_url: safePhotoUrl,
    };
    try {
      await this.customerApi.updateProfile(dto);
      this.updateProfile({
        ...patch,
        firstName,
        lastName,
        displayName,
        fullName,
        phone,
        email,
        photoUrl: safePhotoUrl ?? patch.photoUrl ?? current.photoUrl,
      });
      return {ok: true};
    } catch (err: unknown) {
      return {ok: false, error: formatApiErrorMessage(err, 'Unable to update profile.')};
    }
  }
}
