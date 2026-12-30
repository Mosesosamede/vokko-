import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {BehaviorSubject} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {Booking, ProviderBrand} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {JobProgressPage} from './job-progress-page';
import {ReviewPage} from './review-page';
import {RiderTrackingPage} from './rider-tracking-page';
import {ServiceCompletionPage} from './service-completion-page';

const API_BASE = 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1';

describe('Phase 6 Service Completion, Return Delivery, and Reviews', () => {
  let httpMock: HttpTestingController;
  let api: CustomerApiService;
  let store: VokkoStore;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let mockRoute: {
    snapshot: {paramMap: ReturnType<typeof convertToParamMap>};
    paramMap: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  };

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  function seedBookingAndProvider(overrides?: Partial<Booking>): void {
    const provider: ProviderBrand = {
      id: 'prov-p6-1',
      name: 'Sparkle Clean Hub',
      initials: 'SC',
      brandTint: '#FEF6D8',
      phone: '+2348099988877',
      dispatchContactName: 'Branch Dispatch',
      facilityAddress: {
        street: '14 Adeola Odeku, Victoria Island',
        area: 'Victoria Island',
        city: 'Lagos',
        latitude: 6.429,
        longitude: 3.421,
      },
      verified: true,
      rating: 4.8,
      reviewCount: 25,
      mainCategoryId: 'cat-laundry',
      mainCategoryName: 'Laundry & Dry Cleaning',
      serviceIds: ['svc-1'],
      operatingAreas: ['Victoria Island', 'Ikoyi'],
      distanceByArea: {'Victoria Island': 1.5},
      about: 'Laundry specialists',
      availability: 'Available',
      coverImage: '',
      portfolioImages: [],
      reviews: [],
    };
    store.providers.set([provider]);

    const booking: Booking = {
      id: 'bkg-p6-1',
      backendBookingId: 'bkg-p6-1',
      backendOrderId: 'ord-601',
      reference: 'VOK-BK-601',
      requestId: 'req-601',
      offerId: 'off-601',
      serviceId: 'svc-1',
      serviceName: 'Wash & Iron (4 items)',
      categoryId: 'cat-laundry',
      providerId: 'prov-p6-1',
      branchName: 'Victoria Island Hub',
      branchAddress: '14 Adeola Odeku, Victoria Island, Lagos',
      branchLatitude: 6.429,
      branchLongitude: 3.421,
      address: {
        id: 'addr-pickup',
        label: 'Home',
        street: '10 Akin Adesola St',
        area: 'Victoria Island',
        city: 'Lagos',
        formattedAddress: '10 Akin Adesola St, Victoria Island, Lagos',
        instructions: 'Pickup at gate',
        isDefault: true,
        latitude: 6.434,
        longitude: 3.428,
      },
      deliveryAddress: {
        id: 'addr-return',
        label: 'Work',
        street: '22 Bourdillon Rd',
        area: 'Ikoyi',
        city: 'Lagos',
        formattedAddress: '22 Bourdillon Rd, Ikoyi, Lagos',
        instructions: 'Leave with reception',
        isDefault: false,
        latitude: 6.4521,
        longitude: 3.4389,
      },
      scheduledDate: '2026-12-29',
      scheduledSlot: '10:00 AM',
      agreedPrice: 6000,
      pickupDeliveryIncluded: true,
      pickupFee: 1200,
      deliveryFee: 1400,
      platformFee: 300,
      noShowFee: 0,
      noShowFeeApplied: 0,
      agreedPriceKobo: 600000,
      platformFeeKobo: 30000,
      pickupFeeKobo: 120000,
      returnFeeKobo: 140000,
      deliveryFeeKobo: 260000,
      totalReservedKobo: 890000,
      paymentStatus: 'paid',
      backendPaymentStatus: 'paid',
      backendStatus: 'ready_for_return',
      status: 'awaiting_confirmation',
      liveLocationEnabled: true,
      progressSteps: [
        {key: 'confirmed', label: 'Booking accepted', completed: true},
        {key: 'items_received', label: 'Items received', completed: true},
        {key: 'in_progress', label: 'Service in progress', completed: true},
        {key: 'service_completed', label: 'Service completed', completed: true},
        {key: 'ready_for_return', label: 'Ready for return delivery', completed: true},
        {key: 'completed', label: 'Delivered & completed', completed: false},
      ],
      backendItems: [
        {
          product_name: 'Executive Shirt',
          quantity: 4,
          service_operation: 'wash_and_iron',
          total_price_kobo: 600000,
        },
      ],
      createdAt: '2026-12-29',
      ...overrides,
    };
    store.bookings.set([booking]);
  }

  function buildBackendBookingRow(overrides?: Record<string, unknown>): Record<string, unknown> {
    return {
      id: 'bkg-p6-1',
      booking_reference: 'VOK-BK-601',
      order_id: 'ord-601',
      provider_id: 'prov-p6-1',
      branch_name: 'Victoria Island Hub',
      branch_address: '14 Adeola Odeku, Victoria Island, Lagos',
      branch_latitude: 6.429,
      branch_longitude: 3.421,
      latitude: 6.434,
      longitude: 3.428,
      status: 'ready_for_return',
      payment_status: 'paid',
      agreed_price_kobo: 600000,
      platform_fee_kobo: 30000,
      pickup_fee_kobo: 120000,
      return_fee_kobo: 140000,
      delivery_fee_kobo: 260000,
      total_reserved_kobo: 890000,
      scheduled_date: '2026-12-29',
      scheduled_time: '10:00',
      formatted_address: '10 Akin Adesola St, Victoria Island, Lagos',
      requires_pickup: true,
      requires_return_delivery: true,
      pickup_confirmed_at: '2026-12-29T09:30:00Z',
      items: [
        {
          product_id: 'prod-1',
          product_name: 'Executive Shirt',
          quantity: 4,
          service_operation: 'wash_and_iron',
          total_price_kobo: 600000,
        },
      ],
      history: [
        {status: 'service_in_progress', created_at: '2026-12-29T10:00:00Z'},
        {status: 'service_completed', created_at: '2026-12-29T12:15:00Z'},
        {status: 'ready_for_return', created_at: '2026-12-29T12:20:00Z'},
      ],
      dispatches: [],
      ...overrides,
    };
  }

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    paramMap$ = new BehaviorSubject(convertToParamMap({bookingId: 'bkg-p6-1'}));
    mockRoute = {
      snapshot: {paramMap: convertToParamMap({bookingId: 'bkg-p6-1'})},
      paramMap: paramMap$,
    };

    await TestBed.configureTestingModule({
      imports: [JobProgressPage, RiderTrackingPage, ServiceCompletionPage, ReviewPage],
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
      access_token: 'test-jwt-p6',
      refresh_token: 'test-refresh-p6',
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'user-p6',
        email: 'customer@vokko.test',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {},
        aud: 'authenticated',
        created_at: '',
      },
    } as unknown as Session;
    vi.spyOn(auth, 'getSession').mockResolvedValue({data: {session: mockSession}, error: null} as never);
    vi.spyOn(auth, 'setSession').mockResolvedValue({
      data: {user: mockSession.user, session: mockSession},
      error: null,
    } as never);
    await api.setSessionFromTokens('test-jwt-p6', 'test-refresh-p6');
    store.isAuthenticated.set(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    httpMock.match(() => true).forEach((req) => req.flush({}));
  });

  it('JobProgressPage renders backend milestones/history and forbids client-side provider milestone mutation', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(JobProgressPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) => req.flush(buildBackendBookingRow()));
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'track_booking')
      .forEach((req) => req.flush({message: 'No active dispatch'}, {status: 404, statusText: 'Not Found'}));

    await flushMicrotasks();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Booking accepted');
    expect(text).toContain('Items received');
    expect(text).toContain('Service in progress');
    expect(text).toContain('Service completed');
    expect(text).toContain('Ready for return delivery');
    expect(text).toContain('Refresh status');
    expect(text).not.toContain('Update to next job milestone');
  });

  it('RiderTrackingPage treats return delivery independently: maps provider branch as origin and customer return address as destination, and fetches return quotes', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(RiderTrackingPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'track_booking')
      .forEach((req) =>
        req.flush({
          dispatchReference: 'DSP-RET-202',
          leg: 'provider_to_customer',
          status: 'rider_on_the_way',
          riderName: 'Ibrahim Musa',
          estimatedPickupArrival: null,
          estimatedDeliveryArrival: '2026-12-29T13:15:00Z',
          riderLocation: {
            latitude: 6.441,
            longitude: 3.431,
            updatedAt: new Date().toISOString(),
          },
          callEnabled: false,
          callPhoneNumber: null,
          chatEnabled: false,
          chatChannelId: null,
          trackingUrl: null,
        }),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) => req.flush(buildBackendBookingRow()));

    await flushMicrotasks();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Return delivery & rider tracking');
    expect(text).toContain('Return pickup origin (Provider branch)');
    expect(text).toContain('Victoria Island Hub');
    expect(text).toContain('Confirmed return destination');
    expect(text).toContain('22 Bourdillon Rd, Ikoyi, Lagos');
    expect(text).toContain('Ibrahim Musa');
    expect(text).toContain('₦1,400');

    // Origin pin is provider branch; destination pin is exact customer return address
    expect(fixture.componentInstance.mapPickupPin().latitude).toBe(6.429);
    expect(fixture.componentInstance.mapPickupPin().longitude).toBe(3.421);
    expect(fixture.componentInstance.mapDestinationPin()?.latitude).toBe(6.4521);
    expect(fixture.componentInstance.mapDestinationPin()?.longitude).toBe(3.4389);

    // Independent return quote check
    const quotePromise = fixture.componentInstance.fetchReturnQuotes();
    await flushMicrotasks();
    const quoteReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'request_logistics_quotes',
    );
    expect(quoteReq.request.body.leg).toBe('provider_to_customer');
    quoteReq.flush([
      {
        quoteId: 'Q-RET-88',
        providerName: 'Gokada Return',
        serviceLevel: 'Express Bike',
        deliveryFeeKobo: 155000,
        estimatedPickupAt: '2026-12-29T12:40:00Z',
        estimatedDeliveryAt: '2026-12-29T13:20:00Z',
        expiresAt: '2026-12-29T12:35:00Z',
      },
    ]);
    await quotePromise;
    expect(fixture.componentInstance.returnQuotes().length).toBe(1);
  });

  it('ServiceCompletionPage keeps booking unconfirmed on API failure and completes cleanly after confirm_logistics_delivery', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(ServiceCompletionPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) => req.flush(buildBackendBookingRow()));
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_reviews')
      .forEach((req) => req.flush([]));

    await flushMicrotasks();
    fixture.detectChanges();

    const preText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(preText).toContain('Executive Shirt');
    expect(preText).toContain('× 4');
    expect(preText).toContain('₦6,000');
    expect(preText).toContain('₦1,200');
    expect(preText).toContain('₦1,400');

    fixture.componentInstance.pinControl.setValue('9944');
    fixture.componentInstance.notesControl.setValue('Received in good shape');

    // Attempt 1 fails on backend -> booking must stay unconfirmed!
    const failPromise = fixture.componentInstance.confirmCompletion();
    await flushMicrotasks();
    const failReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'confirm_logistics_delivery',
    );
    expect(failReq.request.body).toEqual({
      action: 'confirm_logistics_delivery',
      bookingId: 'bkg-p6-1',
      pin: '9944',
      notes: 'Received in good shape',
    });
    failReq.flush(
      {message: 'Delivery PIN mismatch'},
      {status: 400, statusText: 'Bad Request'},
    );
    await failPromise;
    fixture.detectChanges();

    expect(fixture.componentInstance.isCompleted()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain('Delivery PIN mismatch');

    // Attempt 2 succeeds on backend
    const okPromise = fixture.componentInstance.confirmCompletion();
    await flushMicrotasks();
    const okReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'confirm_logistics_delivery',
    );
    okReq.flush({
      booking: buildBackendBookingRow({
        status: 'completed',
        delivery_confirmed_at: '2026-12-29T13:30:00Z',
      }),
      capture: {
        earning: null,
        holdUntil: '2026-12-30T13:30:00Z',
        reference: 'SET-P6-881',
      },
    });
    await flushMicrotasks();
    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) =>
        req.flush(
          buildBackendBookingRow({
            status: 'completed',
            delivery_confirmed_at: '2026-12-29T13:30:00Z',
          }),
        ),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/payments`)
      .forEach((req) => req.flush([]));
    await okPromise;
    fixture.detectChanges();

    const doneText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.isCompleted()).toBe(true);
    expect(doneText).toContain('Delivery confirmed & booking completed');
    expect(doneText).toContain('SET-P6-881');
    expect(doneText).toContain('Rate & review your experience');
  });

  it('ReviewPage blocks incomplete bookings, submits eligible reviews via create_review, and renders existing reviews to prevent duplicates', async () => {
    // 1. Incomplete booking cannot be reviewed
    seedBookingAndProvider({status: 'active', backendStatus: 'service_in_progress'});
    const incompleteFixture = TestBed.createComponent(ReviewPage);
    incompleteFixture.detectChanges();
    await flushMicrotasks();
    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) => req.flush(buildBackendBookingRow({status: 'in_progress'})));
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_reviews')
      .forEach((req) => req.flush([]));
    await flushMicrotasks();
    incompleteFixture.detectChanges();

    expect((incompleteFixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'Booking not yet completed',
    );
    expect(
      (incompleteFixture.nativeElement as HTMLElement).querySelector('form'),
    ).toBeNull();
    incompleteFixture.destroy();

    // 2. Completed booking submits review and prevents duplicate via existing review display
    seedBookingAndProvider({status: 'completed', backendStatus: 'completed', reviewed: false});
    const fixture = TestBed.createComponent(ReviewPage);
    fixture.detectChanges();
    await flushMicrotasks();
    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) => req.flush(buildBackendBookingRow({status: 'completed'})));
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_reviews')
      .forEach((req) => req.flush([]));
    await flushMicrotasks();
    fixture.detectChanges();

    fixture.componentInstance.setRating(5);
    fixture.componentInstance.reviewForm.controls.comment.setValue(
      'Spotless ironing and punctual return courier.',
    );

    const submitPromise = fixture.componentInstance.submit();
    await flushMicrotasks();
    const createReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'create_review',
    );
    expect(createReq.request.body).toEqual({
      action: 'create_review',
      bookingId: 'bkg-p6-1',
      rating: 5,
      comment: 'Spotless ironing and punctual return courier.',
    });
    createReq.flush({id: 'rev-601', booking_id: 'bkg-p6-1', rating: 5});
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_reviews')
      .forEach((req) =>
        req.flush([
          {
            id: 'rev-601',
            booking_id: 'bkg-p6-1',
            rating: 5,
            comment: 'Spotless ironing and punctual return courier.',
            created_at: '2026-12-29T14:00:00Z',
            service_name: 'Wash & Iron (4 items)',
            provider: {user_id: 'prov-p6-1', public_brand_name: 'Sparkle Clean Hub'},
          },
        ]),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) => req.flush(buildBackendBookingRow({status: 'completed'})));

    await submitPromise;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Thank you for your review');
    expect(text).toContain('Spotless ironing and punctual return courier.');
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeNull();
  });
});
