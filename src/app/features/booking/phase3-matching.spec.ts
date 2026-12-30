import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {OffersReceivedPage} from '../offers/offers-received-page';
import {BookingFlowPage} from './booking-flow-page';

const API_BASE = 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1';

describe('Phase 3 booking creation and provider matching', () => {
  let httpMock: HttpTestingController;
  let api: CustomerApiService;
  let store: VokkoStore;

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [BookingFlowPage, OffersReceivedPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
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
      access_token: 'test-token',
      refresh_token: 'test-refresh',
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'user-p3',
        email: 'customer@blimi.test',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {},
      },
    } as unknown as Session;
    vi.spyOn(auth, 'getSession').mockResolvedValue({data: {session: mockSession}, error: null} as never);
    vi.spyOn(auth, 'setSession').mockResolvedValue({data: {user: mockSession.user, session: mockSession}, error: null} as never);
    await api.setSessionFromTokens('test-token', 'test-refresh');
    store.isAuthenticated.set(true);

    store.categories.set([
      {
        id: 'cat-cleaning',
        name: 'Home Cleaning',
        shortDescription: '',
        icon: 'cleaning_services',
        image: '',
        slug: 'home-cleaning',
      },
    ]);
    store.services.set([
      {
        id: 'prod-home-clean',
        backendProductId: 'prod-home-clean',
        backendCategoryId: 'cat-cleaning',
        categoryId: 'cat-cleaning',
        name: 'Deep Home Cleaning',
        shortDescription: '',
        durationEstimate: '3 hrs',
        image: '',
        questions: [],
        startingPrice: 0,
      },
    ]);
    store.initBookingDraft({categoryId: 'cat-cleaning', serviceId: 'prod-home-clean', reset: true});
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('blocks create_order when the pickup address is missing exact GPS coordinates', async () => {
    const addr = store.addAddress({
      label: 'Home',
      street: '14 Adeola Odeku St',
      area: 'Victoria Island',
      city: 'Lagos',
      instructions: '',
      isDefault: true,
      backendAddressId: 'addr-no-coords',
    });
    store.updateBookingDraft({addressId: addr.id, scheduledDate: '2099-05-10', scheduledSlot: '10:00 AM'});

    await expect(store.submitServiceRequestWithMatching()).rejects.toThrow(/missing exact GPS coordinates/i);
    httpMock.expectNone(`${API_BASE}/orders`);
  });

  it('preserves exact unrounded coordinates, keeps pickup and return addresses separate, and rejects past dates', async () => {
    const pickup = store.addAddress({
      label: 'Home',
      street: '14 Adeola Odeku St',
      area: 'Victoria Island',
      city: 'Lagos',
      instructions: 'Call gate',
      latitude: 6.4281734,
      longitude: 3.4219582,
      isDefault: true,
      backendAddressId: 'addr-pickup',
    });
    const dropoff = store.addAddress({
      label: 'Work',
      street: '5 Bourdillon Rd',
      area: 'Ikoyi',
      city: 'Lagos',
      instructions: 'Leave at reception',
      latitude: 6.4549128,
      longitude: 3.4346219,
      isDefault: false,
      backendAddressId: 'addr-return',
    });

    store.updateBookingDraft({
      addressId: pickup.id,
      deliveryAddressId: dropoff.id,
      fulfilmentMode: 'pickup_delivery',
      scheduledDate: '2020-01-01',
      scheduledSlot: '10:00 AM',
    });
    await expect(store.submitServiceRequestWithMatching()).rejects.toThrow(/today or a future date/i);

    store.updateBookingDraft({scheduledDate: '2099-05-10', scheduledSlot: '10:00 AM'});
    const submitPromise = store.submitServiceRequestWithMatching();
    await flushMicrotasks();

    const orderReq = httpMock.expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'create_order');
    expect(orderReq.request.body.latitude).toBe(6.4281734);
    expect(orderReq.request.body.longitude).toBe(3.4219582);
    expect(orderReq.request.body.addressId).toBe('addr-pickup');
    expect(orderReq.request.body.deliveryInstructions).toContain('5 Bourdillon Rd');

    orderReq.flush({
      id: 'ord-p3-1',
      $id: 'ord-p3-1',
      order_reference: 'ORD-P3-1',
      items: [],
      category: {id: 'cat-cleaning', name: 'Home Cleaning', slug: 'home-cleaning'},
    });

    await flushMicrotasks();
    const matchReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_order_matches' && r.body?.id === 'ord-p3-1',
    );
    matchReq.flush(
      {message: 'Matching engine temporarily unavailable'},
      {status: 400, statusText: 'Bad Request'},
    );

    const created = await submitPromise;
    expect(created.backendOrderId).toBe('ord-p3-1');
    expect(created.address.id).toBe(pickup.id);
    expect(created.deliveryAddress?.id).toBe(dropoff.id);
    // Error is recorded instead of silently swallowed as empty matches
    expect(created.matchStatus).toBe('error');
    expect(created.matchError).toBeTruthy();
  });

  it('clears stale offers when refresh returns [] and never substitutes customer address as provider facility address', async () => {
    const pickup = store.addAddress({
      label: 'Home',
      street: '14 Adeola Odeku St',
      area: 'Victoria Island',
      city: 'Lagos',
      instructions: '',
      latitude: 6.4281734,
      longitude: 3.4219582,
      isDefault: true,
      backendAddressId: 'addr-pickup',
    });
    store.updateBookingDraft({
      addressId: pickup.id,
      scheduledDate: '2099-05-10',
      scheduledSlot: '10:00 AM',
    });

    const submitPromise = store.submitServiceRequestWithMatching();
    await flushMicrotasks();

    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'create_order')
      .flush({id: 'ord-p3-2', $id: 'ord-p3-2', order_reference: 'ORD-P3-2', items: [], category: null});

    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_order_matches')
      .flush([
        {
          providerId: 'prov-real-1',
          publicBrandName: 'CleanCo Lagos',
          providerType: 'business',
          verificationStatus: 'verified',
          isAvailable: true,
          ratingAvg: 4.8,
          reviewCount: 12,
          completedJobsCount: 40,
          distanceKm: 3.4,
          subtotalKobo: 1500000,
          platformFeeKobo: 10000,
          estimatedTotalKobo: 1510000,
          lineItems: [],
          matchScore: 95,
          scoreBreakdown: {},
        },
      ]);

    const req = await submitPromise;
    expect(store.getOffersForRequest(req.id).length).toBe(1);
    const prov = store.getProvider('prov-real-1');
    expect(prov?.facilityAddress.street).toBe('');
    expect(prov?.facilityAddress.area).toBe('');

    const refreshPromise = store.refreshOrderMatchesWithCustomerApi(req.id);
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'refresh_order_matches')
      .flush([]);

    const refreshRes = await refreshPromise;
    expect(refreshRes.ok).toBe(true);
    expect(store.getOffersForRequest(req.id)).toEqual([]);
    expect(store.getRequest(req.id)?.matchStatus).toBe('empty');
  });

  it('guards expired offers and classifies book_order expiry/network errors while preserving idempotency key on transient failures', async () => {
    const pickup = store.addAddress({
      label: 'Home',
      street: '14 Adeola Odeku St',
      area: 'Victoria Island',
      city: 'Lagos',
      instructions: '',
      latitude: 6.4281734,
      longitude: 3.4219582,
      isDefault: true,
      backendAddressId: 'addr-pickup',
    });
    store.updateBookingDraft({
      addressId: pickup.id,
      scheduledDate: '2099-05-10',
      scheduledSlot: '10:00 AM',
    });

    const submitPromise = store.submitServiceRequestWithMatching();
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'create_order')
      .flush({id: 'ord-p3-3', $id: 'ord-p3-3', order_reference: 'ORD-P3-3', items: [], category: null});
    await flushMicrotasks();
    httpMock
      .expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_order_matches')
      .flush([
        {
          providerId: 'prov-real-2',
          publicBrandName: 'Sparkle Hub',
          providerType: 'business',
          verificationStatus: 'verified',
          isAvailable: true,
          ratingAvg: 4.5,
          reviewCount: 4,
          completedJobsCount: 10,
          distanceKm: 2.1,
          subtotalKobo: 1200000,
          platformFeeKobo: 10000,
          estimatedTotalKobo: 1210000,
          lineItems: [],
          matchScore: 90,
          scoreBreakdown: {},
        },
      ]);
    const req = await submitPromise;
    const offer = store.getOffersForRequest(req.id)[0];

    // 1. Transient 502 error preserves idempotency key
    const pNet = store.confirmOrderFromOffer(offer.id, undefined, 'kora');
    await flushMicrotasks();
    const book1 = httpMock.expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'book_order');
    const firstKey = book1.request.body.idempotencyKey;
    expect(firstKey).toBeTruthy();
    book1.flush({message: 'Bad gateway'}, {status: 502, statusText: 'Bad Gateway'});
    const res1 = await pNet;
    expect(res1.ok).toBe(false);
    expect(res1.errorKind).toBe('network');

    // 2. Retry sends the EXACT same idempotency key; 410 marks offer expired & clears key
    const pExp = store.confirmOrderFromOffer(offer.id, undefined, 'kora');
    await flushMicrotasks();
    const book2 = httpMock.expectOne((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'book_order');
    expect(book2.request.body.idempotencyKey).toBe(firstKey);
    book2.flush({message: 'Offer expired'}, {status: 410, statusText: 'Gone'});
    const res2 = await pExp;
    expect(res2.ok).toBe(false);
    expect(res2.errorKind).toBe('expired');
    expect(store.getOffer(offer.id)?.status).toBe('expired');

    // 3. Subsequent attempt is blocked locally without hitting the server
    const res3 = await store.confirmOrderFromOffer(offer.id, undefined, 'kora');
    expect(res3.ok).toBe(false);
    expect(res3.errorKind).toBe('expired');
    httpMock.expectNone((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'book_order');
  });
});
