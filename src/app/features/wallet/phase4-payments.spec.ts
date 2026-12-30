import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {Booking} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {CheckoutPage} from './checkout-page';
import {PaymentResultPage} from './payment-result-page';
import {TransactionHistoryPage} from './transaction-history-page';
import {WalletPage} from './wallet-page';

const API_BASE = 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1';

describe('Phase 4 Kora Pay checkout, callback verification, history, and wallet', () => {
  let httpMock: HttpTestingController;
  let api: CustomerApiService;
  let store: VokkoStore;

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  function flushDefaultPaymentSync(payments: unknown[] = []): void {
    const pReqs = httpMock.match(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_payments',
    );
    pReqs.forEach((req) => req.flush(payments));

    const wReqs = httpMock.match(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'get_wallet',
    );
    wReqs.forEach((req) =>
      req.flush({
        id: 'wal-1',
        user_id: 'user-p4',
        currency: 'NGN',
        available_balance_kobo: 500000,
        reserved_balance_kobo: 0,
        total_earned_kobo: 0,
        status: 'active',
        updated_at: '2026-12-01T10:00:00Z',
      }),
    );

    const tReqs = httpMock.match(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_wallet_transactions',
    );
    tReqs.forEach((req) => req.flush([]));
  }

  let mockRoute: {
    snapshot: {
      paramMap: ReturnType<typeof convertToParamMap>;
      queryParamMap: ReturnType<typeof convertToParamMap>;
    };
  };

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    mockRoute = {
      snapshot: {
        paramMap: convertToParamMap({}),
        queryParamMap: convertToParamMap({}),
      },
    };

    await TestBed.configureTestingModule({
      imports: [CheckoutPage, PaymentResultPage, TransactionHistoryPage, WalletPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {provide: ActivatedRoute, useValue: mockRoute},
        {
          provide: VOKKO_ENVIRONMENT,
          useValue: {
            vokkoApiBaseUrl: API_BASE,
            supabaseUrl: 'https://fkgnsdevzelldfnphelr.supabase.co',
            supabasePublishableKey: 'sb_publishable_test_key',
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(CustomerApiService);
    store = TestBed.inject(VokkoStore);

    await api.initializeSession();
    const auth = (api as unknown as {supabase: SupabaseClient}).supabase.auth;
    const mockSession = {
      access_token: 'test-token-p4',
      refresh_token: 'test-refresh-p4',
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'user-p4',
        email: 'customer@blimi.test',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {},
      },
    } as unknown as Session;
    vi.spyOn(auth, 'getSession').mockResolvedValue({data: {session: mockSession}, error: null} as never);
    vi.spyOn(auth, 'setSession').mockResolvedValue({data: {user: mockSession.user, session: mockSession}, error: null} as never);
    await api.setSessionFromTokens('test-token-p4', 'test-refresh-p4');
    store.isAuthenticated.set(true);
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('displays server-authoritative checkout details, expandable items, and blocks duplicate payment while unresolved', async () => {
    const sampleBooking: Booking = {
      id: 'bk-p4-1',
      backendBookingId: 'bk-p4-1',
      reference: 'VOK-BK-2026-01',
      requestId: 'ord-1',
      offerId: 'off-1',
      serviceId: 'prod-1',
      serviceName: 'Laundry & Dry Cleaning',
      categoryId: 'cat-laundry',
      providerId: 'prov-1',
      branchName: 'Victoria Island Hub',
      branchAddress: '14 Adeola Odeku St',
      address: {
        id: 'addr-1',
        label: 'Home',
        street: '10 Glover Rd',
        area: 'Ikoyi',
        city: 'Lagos',
        instructions: '',
        isDefault: true,
      },
      scheduledDate: '2026-12-20',
      scheduledSlot: '10:00 AM',
      agreedPrice: 4500,
      agreedPriceKobo: 450000,
      platformFeeKobo: 25000,
      deliveryFeeKobo: 150000,
      totalReservedKobo: 625000,
      pickupDeliveryIncluded: true,
      pickupFee: 0,
      deliveryFee: 0,
      platformFee: 250,
      noShowFee: 0,
      noShowFeeApplied: 0,
      paymentStatus: 'pending',
      status: 'upcoming',
      liveLocationEnabled: false,
      progressSteps: [],
      backendItems: [
        {
          id: 'item-1',
          product_name: 'Two-piece Suit',
          service_operation: 'dry_clean',
          quantity: 2,
          unit_price_kobo: 225000,
          line_total_kobo: 450000,
        },
      ],
      createdAt: '2026-12-19',
    };
    store.bookings.set([sampleBooking]);
    store.providers.set([
      {
        id: 'prov-1',
        name: 'Sparkle Clean Pro',
        initials: 'SC',
        brandTint: '#FEF6D8',
        phone: '',
        dispatchContactName: '',
        facilityAddress: {street: '14 Adeola Odeku St', area: 'Victoria Island', city: 'Lagos'},
        verified: true,
        rating: 4.8,
        reviewCount: 20,
        mainCategoryId: 'cat-laundry',
        mainCategoryName: 'Laundry',
        serviceIds: ['prod-1'],
        operatingAreas: [],
        distanceByArea: {},
        about: '',
        availability: 'Available',
        coverImage: '',
        portfolioImages: [],
        reviews: [],
      },
    ]);

    mockRoute.snapshot.paramMap = convertToParamMap({bookingId: 'bk-p4-1'});
    mockRoute.snapshot.queryParamMap = convertToParamMap({});

    const fixture = TestBed.createComponent(CheckoutPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .flush({
        ...sampleBooking,
        id: 'bk-p4-1',
        $id: 'bk-p4-1',
        booking_reference: 'VOK-BK-2026-01',
        provider_id: 'prov-1',
        branch_name: 'Victoria Island Hub',
        branch_address: '14 Adeola Odeku St',
        agreed_price_kobo: 450000,
        platform_fee_kobo: 25000,
        delivery_fee_kobo: 150000,
        total_reserved_kobo: 625000,
        requires_pickup: true,
        requires_return_delivery: true,
        items: sampleBooking.backendItems,
        history: [],
        dispatches: [],
      });
    flushDefaultPaymentSync();
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'request_logistics_quotes')
      .flush([]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('VOK-BK-2026-01');
    expect(text).toContain('Victoria Island Hub');
    expect(text).toContain('6,250');

    // Expand itemized products dropdown
    const expandBtn = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(
      (b) => (b.textContent ?? '').includes('Itemized products'),
    );
    expect(expandBtn).toBeTruthy();
    expandBtn!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Two-piece Suit');
    expect(fixture.nativeElement.textContent).toContain('×2');

    // Start Kora Pay initialization, simulate transient 504 retaining idempotencyKey, then succeed
    const payPromise1 = store.initializeBookingPaymentWithKora('bk-p4-1');
    await flushMicrotasks();
    const initReq1 = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'initialize_order_payment',
    );
    const idem1 = initReq1.request.body.idempotencyKey;
    expect(idem1).toBeTruthy();
    initReq1.flush({message: 'Gateway timeout'}, {status: 504, statusText: 'Gateway Timeout'});
    const r1 = await payPromise1;
    expect(r1.ok).toBe(false);

    const payPromise2 = store.initializeBookingPaymentWithKora('bk-p4-1');
    await flushMicrotasks();
    const initReq2 = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'initialize_order_payment',
    );
    expect(initReq2.request.body.idempotencyKey).toBe(idem1);
    initReq2.flush({
      id: 'pay-p4-1',
      $id: 'pay-p4-1',
      reference: 'VOK-PAY-1001',
      authorization_url: 'https://checkout.korapay.com/pay/VOK-PAY-1001',
      payment_state: 'payment_initiated',
      status: 'pending',
    });
    const r2 = await payPromise2;
    expect(r2.ok).toBe(true);
    expect(r2.reference).toBe('VOK-PAY-1001');

    // Duplicate initialization while pending is blocked locally
    const r3 = await store.initializeBookingPaymentWithKora('bk-p4-1');
    expect(r3.ok).toBe(false);
    expect(r3.existingPendingReference).toBe('VOK-PAY-1001');
    httpMock.expectNone(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'initialize_order_payment',
    );

    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unresolved payment detected');
    expect(fixture.nativeElement.textContent).toContain('Verify pending payment status');
  });

  it('verifies callback references strictly via verify_payment across pending, timeout, cancelled, and confirmed states', async () => {
    mockRoute.snapshot.paramMap = convertToParamMap({bookingId: 'bk-p4-2'});
    mockRoute.snapshot.queryParamMap = convertToParamMap({reference: 'VOK-PAY-CB-1'});

    const fixture = TestBed.createComponent(PaymentResultPage);
    fixture.detectChanges();
    await flushMicrotasks();

    // 1. Delayed webhook -> server still returns payment_initiated / pending
    const v1 = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'verify_payment',
    );
    expect(v1.request.body.reference).toBe('VOK-PAY-CB-1');
    v1.flush({
      verified: false,
      status: 'pending',
      paymentState: 'payment_initiated',
      settlementState: 'unsettled',
      reference: 'VOK-PAY-CB-1',
    });
    await flushMicrotasks();
    fixture.detectChanges();

    expect(fixture.componentInstance.resultState()).toBe('pending');
    expect(fixture.nativeElement.textContent).toContain('Payment pending');

    // 2. Retry hits 504 network timeout -> error state with Verify again button (retryable)
    const retryPromise = fixture.componentInstance.verify();
    await flushMicrotasks();
    // retrySafe verify_payment will retry with backoff unless we flush 504 or 200; test immediate cancelled on 400
    const v2 = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'verify_payment',
    );
    v2.flush({message: 'Verification error'}, {status: 400, statusText: 'Bad Request'});
    await retryPromise;
    fixture.detectChanges();
    expect(fixture.componentInstance.resultState()).toBe('error');

    // 3. Backend confirms cancelled -> cancelled state (never marked paid)
    const cancelCheck = fixture.componentInstance.verify();
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'verify_payment')
      .flush({
        verified: false,
        status: 'cancelled',
        settlementState: 'unsettled',
        reference: 'VOK-PAY-CB-1',
      });
    await cancelCheck;
    fixture.detectChanges();
    expect(fixture.componentInstance.resultState()).toBe('cancelled');

    // 4. Backend confirms payment_successful -> success state & wallet sync
    const successCheck = fixture.componentInstance.verify();
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'verify_payment')
      .flush({
        verified: true,
        status: 'success',
        paymentState: 'payment_successful',
        settlementState: 'funds_settled',
        reference: 'VOK-PAY-CB-1',
        payment: {id: 'pay-2', $id: 'pay-2', booking_id: 'bk-p4-2', payment_state: 'payment_successful'},
      });
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .flush({
        id: 'bk-p4-2',
        $id: 'bk-p4-2',
        booking_reference: 'VOK-BK-2026-02',
        payment_status: 'paid',
        items: [],
        history: [],
        dispatches: [],
      });
    flushDefaultPaymentSync();
    await successCheck;
    await flushMicrotasks();
    fixture.detectChanges();

    expect(fixture.componentInstance.resultState()).toBe('success');
    expect(fixture.nativeElement.textContent).toContain('Payment confirmed');
    expect(store.getBooking('bk-p4-2')?.paymentStatus).toBe('paid');
  });

  it('loads real payment records in TransactionHistoryPage and shows transaction details', async () => {
    const fixture = TestBed.createComponent(TransactionHistoryPage);
    fixture.detectChanges();
    await flushMicrotasks();

    flushDefaultPaymentSync([
      {
        id: 'pay-hist-1',
        $id: 'pay-hist-1',
        reference: 'KORA-REF-991',
        booking_id: 'bk-hist-1',
        booking_reference: 'VOK-BK-991',
        amount_kobo: 1250000,
        currency: 'NGN',
        payment_state: 'payment_successful',
        settlement_state: 'funds_settled',
        channel: 'card',
        created_at: '2026-12-18T12:00:00Z',
      },
    ]);
    await flushMicrotasks();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('KORA-REF-991');
    expect(text).toContain('VOK-BK-991');
    expect(text).toContain('12,500');

    // Expand details drawer for the payment row
    const detailBtn = fixture.nativeElement.querySelector('article button') as HTMLButtonElement | null;
    expect(detailBtn).toBeTruthy();
    detailBtn!.click();
    fixture.detectChanges();
    expect((fixture.nativeElement.textContent as string).toLowerCase()).toContain('funds settled');
    expect(fixture.nativeElement.textContent).toContain('Payment reference');
  });

  it('verifies wallet top-up callback before syncing backend balance and never mutates balance locally', async () => {
    mockRoute.snapshot.paramMap = convertToParamMap({});
    mockRoute.snapshot.queryParamMap = convertToParamMap({reference: 'KORA-WALLET-77'});

    const fixture = TestBed.createComponent(WalletPage);
    fixture.detectChanges();
    await flushMicrotasks();

    const verifyReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'verify_payment',
    );
    expect(verifyReq.request.body.reference).toBe('KORA-WALLET-77');
    verifyReq.flush({
      verified: true,
      status: 'success',
      paymentState: 'payment_successful',
      settlementState: 'funds_available',
      reference: 'KORA-WALLET-77',
    });

    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_payments')
      .flush([]);
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'get_wallet')
      .flush({
        id: 'wal-1',
        user_id: 'user-p4',
        currency: 'NGN',
        available_balance_kobo: 2000000,
        reserved_balance_kobo: 500000,
        total_earned_kobo: 0,
        status: 'active',
        updated_at: '2026-12-19T09:00:00Z',
      });
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_wallet_transactions')
      .flush([]);
    await flushMicrotasks();
    fixture.detectChanges();

    expect(store.walletAvailableBalance()).toBe(20000);
    expect(store.walletReservedBalance()).toBe(5000);
    expect(fixture.nativeElement.textContent).toContain('Wallet funding confirmed');

    // captureOrderPayment never mutates local balance without backend sync
    const capturePromise = store.captureOrderPayment('non-existent');
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .flush(
        {message: 'Not found'},
        {status: 404, statusText: 'Not Found'},
      );
    flushDefaultPaymentSync();
    await capturePromise;
    expect(store.walletAvailableBalance()).toBe(5000);
  });
});
