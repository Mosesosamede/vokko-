import {inject, Injectable, signal} from '@angular/core';
import {
  CustomerPaymentRow,
  GETCustomerPaymentsVerifyReferenceResponse,
} from './customer-api.models';
import {
  CustomerApiService,
  extractApiError,
  formatApiErrorMessage,
  sanitizeExternalHttpsUrl,
} from './customer-api.service';
import {
  Booking,
  PaymentMethod,
  SettlementRecord,
  TransactionRecord,
  WalletReservation,
} from './models';

export const PENDING_PAYMENT_REFS_KEY = 'blimi_pending_payments_v1';
export const PENDING_WALLET_TOPUP_KEY = 'blimi_pending_wallet_topup_v1';

export interface PendingPaymentTracker {
  reference: string;
  bookingId: string;
  status: 'initiated' | 'pending' | 'successful' | 'failed' | 'cancelled' | 'refunded';
  updatedAt: string;
}

function readPendingPaymentsMap(): Record<string, PendingPaymentTracker> {
  if (typeof sessionStorage === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(PENDING_PAYMENT_REFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, PendingPaymentTracker>)
      : {};
  } catch {
    return {};
  }
}

@Injectable({providedIn: 'root'})
export class WalletStore {
  readonly customerApi = inject(CustomerApiService);

  readonly paymentMethods = signal<PaymentMethod[]>([]);
  readonly transactions = signal<TransactionRecord[]>([]);

  readonly walletAvailableBalance = signal<number>(0);
  readonly walletReservedBalance = signal<number>(0);
  readonly walletCurrency = signal<string>('NGN');
  readonly walletStatus = signal<'idle' | 'loading' | 'ready' | 'disabled' | 'error'>('idle');
  readonly walletError = signal<string | null>(null);
  readonly walletReservations = signal<WalletReservation[]>([]);
  readonly walletSettlements = signal<SettlementRecord[]>([]);
  readonly walletBusy = signal<boolean>(false);

  readonly paymentRecords = signal<TransactionRecord[]>([]);
  readonly paymentsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly paymentsError = signal<string | null>(null);
  readonly pendingPaymentsByBooking = signal<Record<string, PendingPaymentTracker>>(
    readPendingPaymentsMap(),
  );

  reset(): void {
    this.paymentMethods.set([]);
    this.transactions.set([]);
    this.walletAvailableBalance.set(0);
    this.walletReservedBalance.set(0);
    this.walletCurrency.set('NGN');
    this.walletStatus.set('idle');
    this.walletError.set(null);
    this.walletReservations.set([]);
    this.walletSettlements.set([]);
    this.walletBusy.set(false);
    this.paymentRecords.set([]);
    this.paymentsStatus.set('idle');
    this.paymentsError.set(null);
    this.pendingPaymentsByBooking.set({});
    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.removeItem(PENDING_PAYMENT_REFS_KEY);
        sessionStorage.removeItem(PENDING_WALLET_TOPUP_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }

  getOrCreateIdempotencyKey(scope: string): string {
    const storageKey = `blimi_idem_${scope}`;
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem(storageKey);
      if (existing) return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `idem-${crypto.randomUUID()}`
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(storageKey, generated);
    }
    return generated;
  }

  clearIdempotencyKey(scope: string): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(`blimi_idem_${scope}`);
    }
  }

  private persistPendingPaymentsMap(map: Record<string, PendingPaymentTracker>): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.setItem(PENDING_PAYMENT_REFS_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota issues
    }
  }

  recordPendingPayment(
    bookingId: string,
    reference: string,
    status: PendingPaymentTracker['status'] = 'initiated',
  ): void {
    if (!bookingId || !reference.trim()) return;
    const next: Record<string, PendingPaymentTracker> = {
      ...this.pendingPaymentsByBooking(),
      [bookingId]: {
        bookingId,
        reference: reference.trim(),
        status,
        updatedAt: new Date().toISOString(),
      },
    };
    this.pendingPaymentsByBooking.set(next);
    this.persistPendingPaymentsMap(next);
  }

  getPendingPaymentForBooking(bookingId: string): PendingPaymentTracker | undefined {
    const tracker = this.pendingPaymentsByBooking()[bookingId];
    if (tracker) return tracker;
    const unresolvedFromList = this.paymentRecords().find(
      (p) =>
        p.bookingId === bookingId && (p.status === 'pending' || p.status === 'successful'),
    );
    if (unresolvedFromList) {
      return {
        bookingId,
        reference: unresolvedFromList.reference,
        status: unresolvedFromList.status === 'successful' ? 'successful' : 'pending',
        updatedAt: unresolvedFromList.createdAt ?? unresolvedFromList.dateLabel,
      };
    }
    return undefined;
  }

  recordPendingWalletTopupRef(reference: string): void {
    if (!reference.trim() || typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.setItem(PENDING_WALLET_TOPUP_KEY, reference.trim());
    } catch {
      // Ignore storage issues
    }
  }

  getPendingWalletTopupRef(): string {
    if (typeof sessionStorage === 'undefined') return '';
    try {
      return sessionStorage.getItem(PENDING_WALLET_TOPUP_KEY) ?? '';
    } catch {
      return '';
    }
  }

  clearPendingWalletTopupRef(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.removeItem(PENDING_WALLET_TOPUP_KEY);
    } catch {
      // Ignore storage issues
    }
  }

  mapPaymentStatusLabel(rawStatus?: string, paymentState?: string): TransactionRecord['status'] {
    const combined = `${paymentState ?? ''} ${rawStatus ?? ''}`.toLowerCase();
    if (combined.includes('cancel')) return 'cancelled';
    if (combined.includes('refund')) return 'refunded';
    if (
      combined.includes('success') ||
      combined === 'completed' ||
      combined === 'settled' ||
      combined === 'paid'
    ) {
      return 'successful';
    }
    if (combined.includes('fail')) return 'failed';
    if (combined.includes('reserve')) return 'reserved';
    if (combined.includes('capture')) return 'captured';
    if (combined.includes('release')) return 'released';
    return 'pending';
  }

  private mapCustomerPaymentRow(row: CustomerPaymentRow): TransactionRecord {
    const amountKobo = Number(row.amount_kobo ?? row['gross_amount_kobo'] ?? 0);
    const ref = String(row.reference ?? row.payment_reference ?? row.id);
    const bookingId = String(row.booking_id ?? '');
    const bookingRef = String(
      row.booking_reference ?? (bookingId ? `BK-${bookingId.slice(0, 8)}` : 'KORA PAY'),
    );
    const status = this.mapPaymentStatusLabel(row.status, row.payment_state);
    return {
      id: `pay-${row.id || ref}`,
      reference: ref,
      bookingId,
      bookingReference: bookingRef,
      description: String(
        row.description ??
          (bookingId ? `Kora Pay checkout · ${bookingRef}` : 'Kora Pay transaction'),
      ),
      amount: Math.round(amountKobo / 100),
      currency: String(row.currency ?? 'NGN'),
      dateLabel: (row.paid_at ?? row.created_at ?? '').slice(0, 10),
      createdAt: row.paid_at ?? row.created_at,
      methodLabel: String(row.channel ?? row.payment_method ?? row.gateway ?? 'Kora Pay'),
      channel: row.channel ?? row.payment_method,
      settlementState: row.settlement_state,
      rawStatus: row.payment_state ?? row.status,
      failureReason: row.failure_reason,
      source: 'payment',
      status,
    };
  }

  async syncWalletFromBackend(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.walletBusy.set(true);
    this.walletStatus.set('loading');
    this.walletError.set(null);
    try {
      const [walletRes, txnsRes] = await Promise.allSettled([
        this.customerApi.getWallet(),
        this.customerApi.listWalletTransactions(),
      ]);
      if (walletRes.status === 'fulfilled') {
        const w = walletRes.value;
        const rawStatus = String(w.status ?? 'active').toLowerCase();
        if (rawStatus === 'disabled' || rawStatus === 'inactive' || rawStatus === 'suspended') {
          this.walletStatus.set('disabled');
          this.walletError.set('Wallet features are currently disabled for this account.');
        } else {
          this.walletStatus.set('ready');
          this.walletCurrency.set(String(w.currency ?? 'NGN'));
          this.walletAvailableBalance.set(Math.round(Number(w.available_balance_kobo ?? 0) / 100));
          this.walletReservedBalance.set(Math.round(Number(w.reserved_balance_kobo ?? 0) / 100));
        }
      } else {
        const apiErr = extractApiError(walletRes.reason);
        if (apiErr.statusCode === 403 || apiErr.statusCode === 404) {
          this.walletStatus.set('disabled');
          this.walletError.set('Wallet is not enabled on this backend environment.');
        } else {
          this.walletStatus.set('error');
          this.walletError.set(
            formatApiErrorMessage(walletRes.reason, 'Could not load your wallet balance right now.'),
          );
        }
      }

      if (txnsRes.status === 'fulfilled' && Array.isArray(txnsRes.value)) {
        const mapped: TransactionRecord[] = txnsRes.value.map((row) => {
          const amountKobo = Number(
            row['amount_kobo'] ?? row['gross_amount_kobo'] ?? row['net_amount_kobo'] ?? 0,
          );
          const status = this.mapPaymentStatusLabel(
            String(row['status'] ?? 'pending'),
            typeof row['payment_state'] === 'string' ? row['payment_state'] : undefined,
          );
          return {
            id: row.id,
            reference: String(row['reference'] ?? row['transaction_reference'] ?? row.id),
            bookingId: String(row['booking_id'] ?? ''),
            bookingReference: String(row['booking_reference'] ?? row['type'] ?? 'WALLET'),
            description: String(
              row['description'] ?? row['narration'] ?? row['type'] ?? 'Wallet transaction',
            ),
            amount: Math.round(amountKobo / 100),
            currency: String(row['currency'] ?? 'NGN'),
            dateLabel: row.created_at ? row.created_at.slice(0, 10) : '',
            createdAt: row.created_at,
            methodLabel: String(row['payment_method'] ?? 'blimi Wallet'),
            settlementState:
              typeof row['settlement_state'] === 'string' ? row['settlement_state'] : undefined,
            rawStatus: typeof row['status'] === 'string' ? row['status'] : undefined,
            source: 'wallet',
            status,
          };
        });
        this.transactions.set(mapped);
      }
    } finally {
      this.walletBusy.set(false);
    }
  }

  async syncPaymentsFromBackend(): Promise<void> {
    if (!this.customerApi.hasLiveSession()) return;
    this.paymentsStatus.set('loading');
    this.paymentsError.set(null);
    const [paymentsRes] = await Promise.allSettled([
      this.customerApi.listPayments(),
      this.syncWalletFromBackend(),
    ]);
    if (paymentsRes.status === 'fulfilled' && Array.isArray(paymentsRes.value)) {
      const mapped = paymentsRes.value.map((row) => this.mapCustomerPaymentRow(row));
      this.paymentRecords.set(mapped);
      const tracked = {...this.pendingPaymentsByBooking()};
      let changed = false;
      for (const rec of mapped) {
        if (!rec.bookingId) continue;
        const nextStatus: PendingPaymentTracker['status'] =
          rec.status === 'successful'
            ? 'successful'
            : rec.status === 'failed'
              ? 'failed'
              : rec.status === 'cancelled'
                ? 'cancelled'
                : rec.status === 'refunded'
                  ? 'refunded'
                  : 'pending';
        const existing = tracked[rec.bookingId];
        if (!existing || existing.reference === rec.reference || nextStatus === 'successful') {
          tracked[rec.bookingId] = {
            bookingId: rec.bookingId,
            reference: rec.reference,
            status: nextStatus,
            updatedAt: rec.createdAt ?? new Date().toISOString(),
          };
          changed = true;
        }
      }
      if (changed) {
        this.pendingPaymentsByBooking.set(tracked);
        this.persistPendingPaymentsMap(tracked);
      }
      this.paymentsStatus.set('ready');
    } else if (paymentsRes.status === 'rejected') {
      this.paymentsStatus.set('error');
      this.paymentsError.set(
        formatApiErrorMessage(paymentsRes.reason, 'Could not load payment history right now.'),
      );
    }
  }

  async topUpWallet(amount: number): Promise<{
    ok: boolean;
    error?: string;
    checkoutUrl?: string | null;
    reference?: string | null;
  }> {
    const cleanAmount = Math.round(amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount < 500) {
      return {ok: false, error: 'Minimum top-up amount is ₦500.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to fund your wallet.'};
    }
    if (this.walletStatus() === 'disabled') {
      return {ok: false, error: 'Wallet funding is currently unavailable on your account.'};
    }
    this.walletBusy.set(true);
    const amountKobo = cleanAmount * 100;
    const scope = `wallet-fund-${amountKobo}`;
    const idempotencyKey = this.getOrCreateIdempotencyKey(scope);
    try {
      const callbackUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/wallet` : undefined;
      const res = await this.customerApi.initializeWalletFunding({
        amountKobo,
        idempotencyKey,
        callbackUrl,
      });
      const rawUrl =
        res.authorization_url ??
        res.checkout_url ??
        res.payment_url ??
        res.authorizationUrl ??
        res.checkoutUrl ??
        res.paymentUrl;
      const checkoutUrl = sanitizeExternalHttpsUrl(rawUrl);
      const reference = String(res.reference ?? res.payment_reference ?? res.id ?? '');
      if (reference) {
        this.recordPendingWalletTopupRef(reference);
      }
      this.clearIdempotencyKey(scope);
      return {ok: true, checkoutUrl, reference: reference || null};
    } catch (err: unknown) {
      const status = extractApiError(err).statusCode;
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        this.clearIdempotencyKey(scope);
      }
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to initialize wallet funding payment.'),
      };
    } finally {
      this.walletBusy.set(false);
    }
  }

  async initializeBookingPaymentWithKora(
    bookingId: string,
    callbackUrl?: string,
    forceNew = false,
  ): Promise<{
    ok: boolean;
    error?: string;
    checkoutUrl?: string | null;
    reference?: string | null;
    existingPendingReference?: string;
  }> {
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to complete payment.'};
    }
    const existing = this.getPendingPaymentForBooking(bookingId);
    if (!forceNew && existing && (existing.status === 'initiated' || existing.status === 'pending')) {
      return {
        ok: false,
        existingPendingReference: existing.reference,
        error: `Payment ${existing.reference} is still pending verification. Please check its status before starting another payment.`,
      };
    }
    const scope = `booking-pay-${bookingId}`;
    const idempotencyKey = this.getOrCreateIdempotencyKey(scope);
    try {
      const res = await this.customerApi.initializeBookingPayment(bookingId, {
        idempotencyKey,
        callbackUrl:
          callbackUrl ??
          (typeof window !== 'undefined'
            ? `${window.location.origin}/checkout/${encodeURIComponent(bookingId)}/result`
            : undefined),
      });
      const rawUrl =
        res.authorization_url ??
        res.checkout_url ??
        res.payment_url ??
        res.authorizationUrl ??
        res.checkoutUrl ??
        res.paymentUrl;
      const checkoutUrl = sanitizeExternalHttpsUrl(rawUrl);
      const reference = String(res.reference ?? res.payment_reference ?? res.id ?? '');
      if (reference) {
        this.recordPendingPayment(bookingId, reference, 'initiated');
      }
      return {ok: true, checkoutUrl, reference: reference || null};
    } catch (err: unknown) {
      const status = extractApiError(err).statusCode;
      if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        this.clearIdempotencyKey(scope);
      }
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to initialize Kora Pay checkout.'),
      };
    }
  }

  async verifyPaymentReference(
    reference: string,
    bookingId?: string,
    onBookingPaid?: (targetBookingId: string) => void,
  ): Promise<{ok: boolean; data?: GETCustomerPaymentsVerifyReferenceResponse; error?: string}> {
    const cleanRef = reference.trim();
    if (!cleanRef) {
      return {ok: false, error: 'Payment reference is missing.'};
    }
    if (!this.customerApi.hasLiveSession()) {
      return {ok: false, error: 'Please sign in to verify payment status.'};
    }
    try {
      const data = await this.customerApi.verifyPayment(cleanRef);
      const pState = (data.paymentState ?? data.payment?.payment_state ?? null) as string | null;
      const rawStatus = String(data.status ?? data.payment?.status ?? '').toLowerCase();
      const isSuccess =
        pState === 'payment_successful' || data.alreadyVerified === true || data.verified === true;
      const isCancelled = rawStatus === 'cancelled' || rawStatus === 'canceled';
      const isFailed = pState === 'payment_failed' || rawStatus === 'failed';
      const isRefunded = pState === 'refunded' || pState === 'partially_refunded';

      const targetBookingId =
        bookingId ||
        (typeof data.payment?.booking_id === 'string' ? data.payment.booking_id : '') ||
        Object.values(this.pendingPaymentsByBooking()).find((p) => p.reference === cleanRef)
          ?.bookingId ||
        '';

      if (targetBookingId) {
        const nextStatus: PendingPaymentTracker['status'] = isSuccess
          ? 'successful'
          : isCancelled
            ? 'cancelled'
            : isFailed
              ? 'failed'
              : isRefunded
                ? 'refunded'
                : 'pending';
        this.recordPendingPayment(targetBookingId, cleanRef, nextStatus);
        if (isSuccess || isCancelled || isFailed) {
          this.clearIdempotencyKey(`booking-pay-${targetBookingId}`);
        }
        if (isSuccess) {
          onBookingPaid?.(targetBookingId);
        }
      }

      if (this.getPendingWalletTopupRef() === cleanRef && (isSuccess || isCancelled || isFailed)) {
        this.clearPendingWalletTopupRef();
      }

      return {ok: true, data};
    } catch (err: unknown) {
      return {
        ok: false,
        error: formatApiErrorMessage(err, 'Unable to verify payment status with server.'),
      };
    }
  }

  buildBlockedCheckoutTransaction(booking: Booking | undefined, bookingId: string, total: number): TransactionRecord {
    return {
      id: `txn-blocked-${Date.now()}`,
      reference: 'BACKEND-VERIFICATION-REQUIRED',
      bookingId,
      bookingReference: booking?.reference ?? 'BK',
      description: `${booking?.serviceName ?? 'Service'} · Requires backend Kora Pay verification`,
      amount: total,
      dateLabel: new Date().toISOString().slice(0, 10),
      methodLabel: 'Kora Pay',
      status: 'pending',
    };
  }

  addPaymentMethod(method: Omit<PaymentMethod, 'id'>): void {
    const created: PaymentMethod = {
      ...method,
      id: `pm-${Date.now()}`,
    };
    this.paymentMethods.update((list) => {
      const normalized = created.isDefault ? list.map((m) => ({...m, isDefault: false})) : list;
      return [...normalized, created];
    });
  }

  setDefaultPaymentMethod(methodId: string): void {
    this.paymentMethods.update((list) => list.map((m) => ({...m, isDefault: m.id === methodId})));
  }

  removePaymentMethod(methodId: string): void {
    this.paymentMethods.update((list) => {
      const remaining = list.filter((m) => m.id !== methodId);
      if (remaining.length && !remaining.some((m) => m.isDefault)) {
        remaining[0] = {...remaining[0], isDefault: true};
      }
      return remaining;
    });
  }
}
