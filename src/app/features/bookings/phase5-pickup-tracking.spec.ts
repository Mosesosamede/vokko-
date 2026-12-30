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
import {RiderTrackingPage} from './rider-tracking-page';

const API_BASE = 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1';

describe('Phase 5 Pickup and Rider Tracking', () => {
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

  function flushDefaultTrackingSync(overrides?: {
    trackResponse?: Record<string, unknown>;
    trackError?: {status: number; statusText: string; body?: unknown};
    bookingRow?: Record<string, unknown>;
  }): void {
    const trackReqs = httpMock.match(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'track_booking',
    );
    for (const req of trackReqs) {
      if (overrides?.trackError) {
        req.flush(overrides.trackError.body ?? {message: 'Not found'}, {
          status: overrides.trackError.status,
          statusText: overrides.trackError.statusText,
        });
      } else {
        req.flush(
          overrides?.trackResponse ?? {
            dispatchReference: 'DSP-LIVE-101',
            leg: 'customer_to_provider',
            status: 'rider_on_the_way',
            riderName: 'Tunde Adeyemi',
            estimatedPickupArrival: '2026-12-29T10:35:00Z',
            estimatedDeliveryArrival: null,
            riderLocation: {
              latitude: 6.4312,
              longitude: 3.4255,
              updatedAt: new Date().toISOString(),
            },
            callEnabled: true,
            callPhoneNumber: '+2348011223344',
            chatEnabled: true,
            chatChannelId: 'chan-rider-101',
            trackingUrl: 'https://track.example.com/DSP-LIVE-101',
          },
        );
      }
    }

    const bookingReqs = httpMock.match(
      (r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking',
    );
    for (const req of bookingReqs) {
      req.flush(
        overrides?.bookingRow ?? {
          id: 'bkg-p5-1',
          booking_reference: 'VOK-BK-501',
          order_id: 'ord-501',
          provider_id: 'prov-p5-1',
          branch_name: 'Victoria Island Hub',
          branch_address: '14 Adeola Odeku, Victoria Island, Lagos',
          branch_latitude: 6.429,
          branch_longitude: 3.421,
          latitude: 6.434,
          longitude: 3.428,
          status: 'active',
          payment_status: 'paid',
          agreed_price_kobo: 500000,
          platform_fee_kobo: 20000,
          pickup_fee_kobo: 150000,
          delivery_fee_kobo: 300000,
          scheduled_date: '2026-12-29',
          scheduled_time: '10:00',
          formatted_address: '10 Akin Adesola St, Victoria Island, Lagos',
          requires_pickup: true,
          requires_return_delivery: true,
          items: [{product_id: 'prod-1', product_name: 'Dry Cleaning'}],
          history: [],
          dispatches: [],
        },
      );
    }
  }

  function seedBookingAndProvider(opts?: {
    withBranchCoords?: boolean;
    withPickupCoords?: boolean;
  }): void {
    const provider: ProviderBrand = {
      id: 'prov-p5-1',
      name: 'Sparkle Clean Pro',
      initials: 'SC',
      brandTint: '#FEF6D8',
      phone: '+2348099988877',
      dispatchContactName: 'Branch Ops',
      facilityAddress: {
        street: '14 Adeola Odeku, Victoria Island',
        area: 'Victoria Island',
        city: 'Lagos',
        ...(opts?.withBranchCoords !== false
          ? {latitude: 6.429, longitude: 3.421}
          : {}),
      },
      verified: true,
      rating: 4.9,
      reviewCount: 40,
      mainCategoryId: 'cat-laundry',
      mainCategoryName: 'Laundry & Dry Cleaning',
      serviceIds: ['svc-1'],
      operatingAreas: ['Victoria Island'],
      distanceByArea: {'Victoria Island': 1.2},
      about: 'Laundry specialists',
      availability: 'Available',
      coverImage: '',
      portfolioImages: [],
      reviews: [],
    };
    store.providers.set([provider]);

    const booking: Booking = {
      id: 'bkg-p5-1',
      backendBookingId: 'bkg-p5-1',
      backendOrderId: 'ord-501',
      reference: 'VOK-BK-501',
      requestId: 'req-501',
      offerId: 'off-501',
      serviceId: 'svc-1',
      serviceName: 'Dry Cleaning (3 items)',
      categoryId: 'cat-laundry',
      providerId: 'prov-p5-1',
      branchName: 'Victoria Island Hub',
      branchAddress: '14 Adeola Odeku, Victoria Island, Lagos',
      branchLatitude: opts?.withBranchCoords !== false ? 6.429 : undefined,
      branchLongitude: opts?.withBranchCoords !== false ? 3.421 : undefined,
      address: {
        id: 'addr-p5',
        label: 'Home',
        street: '10 Akin Adesola St',
        area: 'Victoria Island',
        city: 'Lagos',
        formattedAddress: '10 Akin Adesola St, Victoria Island, Lagos',
        instructions: 'Call at security gate',
        isDefault: true,
        latitude: opts?.withPickupCoords !== false ? 6.434 : undefined,
        longitude: opts?.withPickupCoords !== false ? 3.428 : undefined,
      },
      scheduledDate: '2026-12-29',
      scheduledSlot: '10:00 AM',
      agreedPrice: 5000,
      pickupDeliveryIncluded: true,
      pickupFee: 1500,
      deliveryFee: 1500,
      platformFee: 200,
      noShowFee: 0,
      noShowFeeApplied: 0,
      agreedPriceKobo: 500000,
      platformFeeKobo: 20000,
      pickupFeeKobo: 150000,
      deliveryFeeKobo: 300000,
      paymentStatus: 'paid',
      status: 'active',
      liveLocationEnabled: true,
      progressSteps: [],
      createdAt: '2026-12-29',
    };
    store.bookings.set([booking]);
  }

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    paramMap$ = new BehaviorSubject(convertToParamMap({bookingId: 'bkg-p5-1'}));
    mockRoute = {
      snapshot: {paramMap: convertToParamMap({bookingId: 'bkg-p5-1'})},
      paramMap: paramMap$,
    };

    await TestBed.configureTestingModule({
      imports: [RiderTrackingPage],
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
      access_token: 'test-jwt-p5',
      refresh_token: 'test-refresh-p5',
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'user-p5',
        email: 'customer@vokko.test',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {},
        aud: 'authenticated',
        created_at: '',
      },
    } as unknown as Session;
    vi.spyOn(auth, 'getSession').mockResolvedValue({data: {session: mockSession}, error: null} as never);
    vi.spyOn(auth, 'setSession').mockResolvedValue({data: {user: mockSession.user, session: mockSession}, error: null} as never);
    await api.setSessionFromTokens('test-jwt-p5', 'test-refresh-p5');
    store.isAuthenticated.set(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    httpMock.match(() => true).forEach((req) => req.flush({}));
  });

  it('displays confirmed pickup address, provider branch, pickup quote, embedded Leaflet map, and authorized Call/Chat controls', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(RiderTrackingPage);
    fixture.detectChanges();
    await flushMicrotasks();
    flushDefaultTrackingSync();
    await flushMicrotasks();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('10 Akin Adesola St, Victoria Island, Lagos');
    expect(text).toContain('Victoria Island Hub');
    expect(text).toContain('14 Adeola Odeku, Victoria Island, Lagos');
    expect(text).toContain('₦1,500');
    expect(text).toContain('Tunde Adeyemi');
    expect(text).toContain('DSP-LIVE-101');
    expect(text).toContain('Call rider');
    expect(text).toContain('Chat with rider');
    expect(text).toContain('Open carrier link');

    const mapEl = (fixture.nativeElement as HTMLElement).querySelector('app-vokko-map');
    expect(mapEl).not.toBeNull();
    expect(fixture.componentInstance.mapDestinationPin()?.latitude).toBe(6.429);
    expect(fixture.componentInstance.mapRiderPin()?.latitude).toBe(6.4312);

    const telLink = (fixture.nativeElement as HTMLElement).querySelector('a[href="tel:+2348011223344"]');
    expect(telLink).not.toBeNull();
  });

  it('omits Call/Chat when unauthorized, hides destination pin when branch coordinates missing, and flags stale GPS updates', async () => {
    seedBookingAndProvider({withBranchCoords: false});
    const staleIso = new Date(Date.now() - 12 * 60 * 1000).toISOString();
    const fixture = TestBed.createComponent(RiderTrackingPage);
    fixture.detectChanges();
    await flushMicrotasks();
    flushDefaultTrackingSync({
      trackResponse: {
        dispatchReference: 'DSP-STALE-2',
        leg: 'customer_to_provider',
        status: 'rider_on_the_way',
        riderName: 'Chidi Obi',
        estimatedPickupArrival: null,
        estimatedDeliveryArrival: null,
        riderLocation: {
          latitude: 6.45,
          longitude: 3.44,
          updatedAt: staleIso,
        },
        callEnabled: false,
        callPhoneNumber: null,
        chatEnabled: false,
        chatChannelId: null,
        trackingUrl: null,
      },
      bookingRow: {
        id: 'bkg-p5-1',
        booking_reference: 'VOK-BK-501',
        provider_id: 'prov-p5-1',
        branch_name: 'Victoria Island Hub',
        branch_address: '14 Adeola Odeku, Victoria Island, Lagos',
        status: 'active',
        payment_status: 'paid',
        formatted_address: '10 Akin Adesola St, Victoria Island, Lagos',
        requires_pickup: true,
        requires_return_delivery: true,
        items: [],
        history: [],
        dispatches: [],
      },
    });
    await flushMicrotasks();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Stale location');
    expect(text).toContain('Provider branch GPS coordinates were not returned for map pinning');
    expect(text).not.toContain('Call rider');
    expect(text).not.toContain('Chat with rider');
    expect(fixture.componentInstance.mapDestinationPin()).toBeNull();
  });

  it('handles unassigned finding_rider, GPS unavailable, and dispatch_failed states without placeholder rider profiles', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(RiderTrackingPage);
    fixture.detectChanges();
    await flushMicrotasks();
    flushDefaultTrackingSync({
      trackResponse: {
        dispatchReference: 'DSP-QUEUE-3',
        leg: 'customer_to_provider',
        status: 'finding_rider',
        riderName: '',
        estimatedPickupArrival: null,
        estimatedDeliveryArrival: null,
        riderLocation: null,
        callEnabled: false,
        callPhoneNumber: null,
        chatEnabled: false,
        chatChannelId: null,
        trackingUrl: null,
      },
    });
    await flushMicrotasks();
    fixture.detectChanges();

    let text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Finding a rider for your pickup');
    expect(text).toContain('Rider GPS position is currently unavailable');
    expect(fixture.componentInstance.hasAssignedRider()).toBe(false);
    expect(fixture.componentInstance.mapRiderPin()).toBeNull();

    // Refresh into dispatch_failed
    void fixture.componentInstance.loadTracking();
    await flushMicrotasks();
    flushDefaultTrackingSync({
      trackResponse: {
        dispatchReference: 'DSP-FAIL-4',
        leg: 'customer_to_provider',
        status: 'dispatch_failed',
        riderName: '',
        estimatedPickupArrival: null,
        estimatedDeliveryArrival: null,
        riderLocation: null,
        callEnabled: false,
        callPhoneNumber: null,
        chatEnabled: false,
        chatChannelId: null,
        trackingUrl: null,
        failureReason: 'No riders available in Victoria Island right now.',
      },
    });
    await flushMicrotasks();
    fixture.detectChanges();

    text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pickup dispatch failed');
    expect(text).toContain('No riders available in Victoria Island right now.');
  });

  it('loads pickup quotes when no dispatch exists yet (404) and allows Retry', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(RiderTrackingPage);
    fixture.detectChanges();
    await flushMicrotasks();
    flushDefaultTrackingSync({
      trackError: {status: 404, statusText: 'Not Found', body: {message: 'Dispatch not found'}},
    });
    await flushMicrotasks();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No active rider dispatch yet');

    const quotePromise = fixture.componentInstance.fetchPickupQuotes();
    await flushMicrotasks();
    const quoteReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'request_logistics_quotes',
    );
    expect(quoteReq.request.body.bookingId).toBe('bkg-p5-1');
    expect(quoteReq.request.body.leg).toBe('customer_to_provider');
    quoteReq.flush([
      {
        quoteId: 'Q-PICKUP-99',
        providerName: 'Kwik Express',
        serviceLevel: 'Standard Bike',
        deliveryFeeKobo: 165000,
        estimatedPickupAt: '2026-12-29T10:25:00Z',
        estimatedDeliveryAt: '2026-12-29T11:05:00Z',
        expiresAt: '2026-12-29T10:15:00Z',
      },
    ]);
    await quotePromise;
    fixture.detectChanges();

    const updatedText = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(updatedText).toContain('Kwik Express · Standard Bike');
    expect(updatedText).toContain('₦1,650');
  });

  it('confirms pickup via backend confirm_logistics_pickup and refreshes server tracking status', async () => {
    seedBookingAndProvider();
    const fixture = TestBed.createComponent(RiderTrackingPage);
    fixture.detectChanges();
    await flushMicrotasks();
    flushDefaultTrackingSync();
    await flushMicrotasks();
    fixture.detectChanges();

    fixture.componentInstance.pinControl.setValue('4829');
    fixture.componentInstance.notesControl.setValue('2 garment bags handed over');
    const confirmPromise = fixture.componentInstance.confirmPickup();
    await flushMicrotasks();

    const confirmReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/payments` && r.body?.action === 'confirm_logistics_pickup',
    );
    expect(confirmReq.request.body).toEqual({
      action: 'confirm_logistics_pickup',
      bookingId: 'bkg-p5-1',
      pin: '4829',
      notes: '2 garment bags handed over',
    });
    confirmReq.flush({id: 'bkg-p5-1', $id: 'bkg-p5-1'});
    await flushMicrotasks();

    flushDefaultTrackingSync({
      trackResponse: {
        dispatchReference: 'DSP-LIVE-101',
        leg: 'customer_to_provider',
        status: 'picked_up',
        riderName: 'Tunde Adeyemi',
        estimatedPickupArrival: '2026-12-29T10:35:00Z',
        estimatedDeliveryArrival: '2026-12-29T11:05:00Z',
        riderLocation: {
          latitude: 6.4301,
          longitude: 3.4222,
          updatedAt: new Date().toISOString(),
        },
        callEnabled: true,
        callPhoneNumber: '+2348011223344',
        chatEnabled: false,
        chatChannelId: null,
        trackingUrl: null,
        pickupConfirmedAt: '2026-12-29T10:36:00Z',
      },
    });
    await confirmPromise;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pickup confirmed');
    expect(fixture.componentInstance.isPickupConfirmed()).toBe(true);
  });
});
