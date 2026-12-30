import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {BehaviorSubject} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {Booking, ProviderBrand} from '../../core/models';
import {PushNotificationsService} from '../../core/push-notifications.service';
import {VokkoStore} from '../../core/vokko-store';
import {ActivityPage} from '../activity/activity-page';
import {BookingChatPage} from '../bookings/booking-chat-page';
import {BookingDetailsPage} from '../bookings/booking-details-page';
import {BookingsPage} from '../bookings/bookings-page';
import {SettingsPage} from './settings-page';
import {SupportPage} from './support-page';

const API_BASE = 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1';

describe('Phase 7 Customer Account Ecosystem', () => {
  let httpMock: HttpTestingController;
  let api: CustomerApiService;
  let store: VokkoStore;
  let pushService: PushNotificationsService;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let updateUserSpy: ReturnType<typeof vi.fn>;
  let signOutSpy: ReturnType<typeof vi.fn>;

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  function flushNonTestBackgroundRequests(): void {
    httpMock
      .match(
        (r) =>
          r.url === `${API_BASE}/marketplace` ||
          (r.url === `${API_BASE}/foundation` && r.body?.action !== 'booking_history' && r.body?.action !== 'firebase_config'),
      )
      .forEach((req) => req.flush({data: []}));
  }

  function makeProvider(id = 'prov-p7-1'): ProviderBrand {
    return {
      id,
      name: 'Sparkle Clean Hub',
      initials: 'SC',
      brandTint: '#FEF6D8',
      phone: '+2348012345678',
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
      operatingAreas: ['Victoria Island'],
      distanceByArea: {'Victoria Island': 1.2},
      about: 'Laundry care specialists',
      availability: 'Available today',
      coverImage: '',
      portfolioImages: [],
      reviews: [],
    };
  }

  function makeBooking(overrides?: Partial<Booking>): Booking {
    return {
      id: 'bkg-p7-1',
      backendBookingId: 'bkg-p7-1',
      backendOrderId: 'ord-p7-1',
      reference: 'VOK-BK-701',
      requestId: 'req-p7-1',
      offerId: 'off-p7-1',
      serviceId: 'svc-1',
      serviceName: 'Wash & Iron (6 items)',
      categoryId: 'cat-laundry',
      providerId: 'prov-p7-1',
      branchName: 'VI Main Branch',
      branchAddress: '14 Adeola Odeku, Victoria Island, Lagos',
      address: {
        id: 'addr-1',
        label: 'Home',
        street: '10 Akin Adesola St',
        area: 'Victoria Island',
        city: 'Lagos',
        instructions: 'Call at gate',
        isDefault: true,
        latitude: 6.434,
        longitude: 3.428,
      },
      scheduledDate: '2026-04-20',
      scheduledSlot: '10:00 AM',
      agreedPrice: 4500,
      pickupDeliveryIncluded: true,
      pickupFee: 1000,
      deliveryFee: 1000,
      platformFee: 600,
      noShowFee: 2000,
      noShowFeeApplied: 0,
      totalReservedKobo: 710000,
      paymentStatus: 'paid',
      backendStatus: 'in_progress',
      status: 'active',
      liveLocationEnabled: false,
      progressSteps: [
        {key: 'confirmed', label: 'Booking confirmed', completed: true},
        {key: 'in_progress', label: 'Service in progress', completed: true},
      ],
      createdAt: '2026-04-18',
      ...overrides,
    };
  }

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    paramMap$ = new BehaviorSubject(convertToParamMap({bookingId: 'bkg-p7-1'}));
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [
        BookingsPage,
        ActivityPage,
        BookingChatPage,
        BookingDetailsPage,
        SupportPage,
        SettingsPage,
      ],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            get snapshot() {
              return {
                paramMap: paramMap$.value,
                queryParamMap: queryParamMap$.value,
              };
            },
            paramMap: paramMap$.asObservable(),
            queryParamMap: queryParamMap$.asObservable(),
          },
        },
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
    pushService = TestBed.inject(PushNotificationsService);

    await api.initializeSession();
    const auth = (api as unknown as {supabase: SupabaseClient}).supabase.auth;
    const mockSession = {
      access_token: 'jwt-phase7-token',
      refresh_token: 'refresh-phase7-token',
      expires_in: 3600,
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'cust-p7-1',
        email: 'ada@vokko.ng',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {
          first_name: 'Ada',
          last_name: 'Obi',
          display_name: 'adaobi',
        },
        aud: 'authenticated',
        created_at: '',
      },
    } as unknown as Session;

    vi.spyOn(auth, 'getSession').mockResolvedValue({data: {session: mockSession}, error: null} as never);
    vi.spyOn(auth, 'setSession').mockResolvedValue({
      data: {user: mockSession.user, session: mockSession},
      error: null,
    } as never);
    updateUserSpy = vi.spyOn(auth, 'updateUser').mockResolvedValue({
      data: {user: mockSession.user},
      error: null,
    } as never);
    signOutSpy = vi.spyOn(auth, 'signOut').mockResolvedValue({error: null} as never);

    await api.setSessionFromTokens('jwt-phase7-token', 'refresh-phase7-token');
    store.isAuthenticated.set(true);
    store.providers.set([makeProvider()]);
    flushNonTestBackgroundRequests();
  });

  const originalNotificationDescriptor = Object.getOwnPropertyDescriptor(window, 'Notification');

  afterEach(() => {
    delete (globalThis as {__vokkoAcquirePushToken?: unknown}).__vokkoAcquirePushToken;
    if (originalNotificationDescriptor) {
      Object.defineProperty(window, 'Notification', originalNotificationDescriptor);
    } else {
      delete (window as unknown as {Notification?: unknown}).Notification;
    }
    vi.restoreAllMocks();
    httpMock.match(() => true).forEach((req) => req.flush({}));
  });

  it('reconciles list_bookings with booking_history and displays provider, branch, payment status, date, and total', async () => {
    const refreshPromise = store.refreshBookings();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'list_bookings')
      .forEach((req) =>
        req.flush([
          {
            id: 'bkg-p7-1',
            $id: 'bkg-p7-1',
            booking_reference: 'VOK-BK-701',
            provider_id: 'prov-p7-1',
            branch_name: 'VI Main Branch',
            status: 'in_progress',
            payment_status: 'paid',
            scheduled_date: '2026-04-20',
            scheduled_time: '10:00 AM',
            total_reserved_kobo: 710000,
            items: [{product_id: 'svc-1', product_name: 'Wash & Iron (6 items)', quantity: 6}],
            created_at: '2026-04-18T09:00:00Z',
          },
        ]),
      );

    httpMock
      .match((r) => r.url === `${API_BASE}/foundation` && r.body?.action === 'booking_history')
      .forEach((req) =>
        req.flush([
          {
            id: 'bkg-p7-hist-2',
            booking_reference: 'VOK-BK-650',
            status: 'completed',
            agreed_price_kobo: 320000,
            total_reserved_kobo: 380000,
            scheduled_date: '2026-04-10',
            scheduled_time: '02:00 PM',
            provider_id: 'prov-p7-1',
            created_at: '2026-04-09T11:00:00Z',
          },
        ]),
      );

    await refreshPromise;
    expect(store.bookings().length).toBe(2);

    const fixture = TestBed.createComponent(BookingsPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'list_bookings')
      .forEach((req) =>
        req.flush([
          {
            id: 'bkg-p7-1',
            $id: 'bkg-p7-1',
            booking_reference: 'VOK-BK-701',
            provider_id: 'prov-p7-1',
            branch_name: 'VI Main Branch',
            status: 'in_progress',
            payment_status: 'paid',
            scheduled_date: '2026-04-20',
            scheduled_time: '10:00 AM',
            total_reserved_kobo: 710000,
            items: [{product_id: 'svc-1', product_name: 'Wash & Iron (6 items)', quantity: 6}],
            created_at: '2026-04-18T09:00:00Z',
          },
        ]),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/foundation` && r.body?.action === 'booking_history')
      .forEach((req) => req.flush([]));

    await flushMicrotasks();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('VOK-BK-701');
    expect(text).toContain('Sparkle Clean Hub · VI Main Branch');
    expect(text).toContain('Paid');
    expect(text).toContain('7,100');
  });

  it('loads real backend notifications, opens detail view, and only marks read on API success', async () => {
    const fixture = TestBed.createComponent(ActivityPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_notifications')
      .forEach((req) =>
        req.flush([
          {
            id: 'notif-1',
            $id: 'notif-1',
            title: 'Pickup confirmed',
            body: 'Your garments are on the way to the provider branch.',
            category: 'bookings',
            is_read: false,
            action_url: '/bookings/bkg-p7-1',
            created_at: '2026-04-20T10:15:00Z',
          },
        ]),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/foundation` && r.body?.action === 'firebase_config')
      .forEach((req) =>
        req.flush({
          projectId: null,
          apiKey: null,
          authDomain: null,
          storageBucket: null,
          messagingSenderId: null,
          appId: null,
          vapidKey: null,
          serviceWorkerPath: '/firebase-messaging-sw.js',
          serverPushStatus: 'not_configured',
          authMode: 'not_configured',
        }),
      );
    await flushMicrotasks();
    fixture.detectChanges();

    // First attempt fails -> notification MUST stay unread
    const failPromise = fixture.componentInstance.markRead('notif-1');
    await flushMicrotasks();
    const failReq = httpMock.expectOne(
      (r) =>
        r.url === `${API_BASE}/payments` &&
        r.body?.action === 'mark_notification_read' &&
        r.body?.id === 'notif-1',
    );
    failReq.flush(
      {message: 'Server temporarily unavailable'},
      {status: 503, statusText: 'Service Unavailable'},
    );
    await failPromise;
    fixture.detectChanges();
    expect(store.unreadNotificationCount()).toBe(1);
    expect(fixture.componentInstance.errorMessage()).toBeTruthy();

    // Clicking notification opens detail and retries mark-read successfully
    const openPromise = fixture.componentInstance.openNotification(store.notifications()[0]);
    await flushMicrotasks();
    const okReq = httpMock.expectOne(
      (r) =>
        r.url === `${API_BASE}/payments` &&
        r.body?.action === 'mark_notification_read' &&
        r.body?.id === 'notif-1',
    );
    okReq.flush({id: 'notif-1', $id: 'notif-1', is_read: true});
    await openPromise;
    fixture.detectChanges();

    expect(store.unreadNotificationCount()).toBe(0);
    expect(fixture.componentInstance.selectedItem()?.id).toBe('notif-1');
    expect(fixture.nativeElement.textContent).toContain('Open related booking');
  });

  it('never fabricates fake local notifications or SUP tickets on pushLogisticsNotification / submitSupportTicket', async () => {
    store.notifications.set([]);
    store.tickets.set([]);

    store.pushLogisticsNotification('Fake title', 'Fake desc', '/bookings/1');
    await flushMicrotasks();
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_notifications')
      .forEach((req) => req.flush([]));
    await flushMicrotasks();

    store.submitSupportTicket('Fake subject', 'Fake body', 'VOK-BK-701');
    expect(store.notifications().length).toBe(0);
    expect(store.tickets().length).toBe(0);
  });

  it('registers FCM device token when configured & permitted and deregisters it on logout', async () => {
    const requestPermissionSpy = vi.fn().mockResolvedValue('granted');
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        permission: 'default',
        requestPermission: requestPermissionSpy,
      },
    });
    (globalThis as {__vokkoAcquirePushToken?: unknown}).__vokkoAcquirePushToken = async () =>
      'fcm-web-token-xyz-987';

    const regPromise = pushService.requestPermissionAndRegister();
    await flushMicrotasks();
    const cfgReq = httpMock.expectOne(
      (r) => r.url === `${API_BASE}/foundation` && r.body?.action === 'firebase_config',
    );
    cfgReq.flush({
      projectId: 'vokko-prod',
      apiKey: 'AIzaTestWebKey',
      authDomain: 'vokko-prod.firebaseapp.com',
      storageBucket: 'vokko-prod.appspot.com',
      messagingSenderId: '1234567890',
      appId: '1:1234567890:web:abc',
      vapidKey: 'BTestVapidKey123',
      serviceWorkerPath: '/firebase-messaging-sw.js',
      serverPushStatus: 'configured',
      authMode: 'service_account',
    });
    await flushMicrotasks();

    const regReq = httpMock.expectOne(
      (r) =>
        r.url === `${API_BASE}/payments` &&
        r.body?.action === 'register_device_token' &&
        r.body?.deviceToken === 'fcm-web-token-xyz-987' &&
        r.body?.platform === 'web' &&
        r.body?.appType === 'customer',
    );
    regReq.flush({id: 'dev-1', $id: 'dev-1'});
    const regResult = await regPromise;
    expect(regResult.ok).toBe(true);
    expect(pushService.registrationStatus()).toBe('registered');

    // Logging out must deregister the FCM token BEFORE Supabase signOut clears session
    const logoutPromise = store.logout();
    await flushMicrotasks();
    const delReq = httpMock.expectOne(
      (r) =>
        r.url === `${API_BASE}/payments` &&
        r.body?.action === 'remove_device_token' &&
        r.body?.deviceToken === 'fcm-web-token-xyz-987',
    );
    delReq.flush({removed: true});
    await logoutPromise;

    expect(pushService.registeredToken()).toBeNull();
    expect(signOutSpy).toHaveBeenCalled();
  });

  it('submits real booking disputes through open_booking_dispute without creating fake SUP tickets', async () => {
    store.bookings.set([makeBooking()]);
    queryParamMap$.next(convertToParamMap({bookingRef: 'VOK-BK-701'}));

    const fixture = TestBed.createComponent(SupportPage);
    fixture.detectChanges();

    fixture.componentInstance.form.patchValue({
      bookingId: 'bkg-p7-1',
      reason: 'item_damaged',
      description: 'White shirt collar returned stained.',
    });

    const submitPromise = fixture.componentInstance.submitDispute();
    await flushMicrotasks();
    const disputeReq = httpMock.expectOne(
      (r) =>
        r.url === `${API_BASE}/orders` &&
        r.body?.action === 'open_booking_dispute' &&
        r.body?.id === 'bkg-p7-1' &&
        r.body?.reason === 'item_damaged' &&
        r.body?.description === 'White shirt collar returned stained.',
    );
    disputeReq.flush({
      id: 'disp-backend-42',
      $id: 'disp-backend-42',
      created_at: '2026-04-20T12:00:00Z',
    });
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) =>
        req.flush({
          id: 'bkg-p7-1',
          $id: 'bkg-p7-1',
          booking_reference: 'VOK-BK-701',
          provider_id: 'prov-p7-1',
          status: 'disputed',
        }),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_notifications')
      .forEach((req) => req.flush([]));

    await submitPromise;
    fixture.detectChanges();

    expect(store.tickets().length).toBe(0);
    expect(store.disputes().length).toBe(1);
    expect(store.disputes()[0].id).toBe('disp-backend-42');
    expect(fixture.nativeElement.textContent).toContain('disp-backend-42');

    // BookingDetailsPage also shows the submitted dispute
    const detailFixture = TestBed.createComponent(BookingDetailsPage);
    detailFixture.detectChanges();
    await flushMicrotasks();
    httpMock
      .match((r) => r.url === `${API_BASE}/orders` && r.body?.action === 'get_booking')
      .forEach((req) =>
        req.flush({
          id: 'bkg-p7-1',
          $id: 'bkg-p7-1',
          booking_reference: 'VOK-BK-701',
          provider_id: 'prov-p7-1',
          status: 'disputed',
        }),
      );
    httpMock
      .match((r) => r.url === `${API_BASE}/payments` && r.body?.action === 'list_reviews')
      .forEach((req) => req.flush([]));
    await flushMicrotasks();
    detailFixture.detectChanges();
    expect(detailFixture.nativeElement.textContent).toContain('disp-backend-42');
  });

  it('shows honest unsupported chat state on BookingChatPage with zero simulated replies', () => {
    store.bookings.set([makeBooking()]);
    const fixture = TestBed.createComponent(BookingChatPage);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('In-app booking chat is not enabled');
    expect(text).not.toContain('Replies in a few mins');
    expect(store.getChatMessages('bkg-p7-1').length).toBe(0);
  });

  it('updates password via Supabase SDK and blocks misleading account deletion simulation in SettingsPage', async () => {
    const fixture = TestBed.createComponent(SettingsPage);
    fixture.detectChanges();
    await flushMicrotasks();

    httpMock
      .match((r) => r.url === `${API_BASE}/foundation` && r.body?.action === 'firebase_config')
      .forEach((req) =>
        req.flush({
          projectId: null,
          apiKey: null,
          authDomain: null,
          storageBucket: null,
          messagingSenderId: null,
          appId: null,
          vapidKey: null,
          serviceWorkerPath: '/firebase-messaging-sw.js',
          serverPushStatus: 'not_configured',
          authMode: 'not_configured',
        }),
      );
    await flushMicrotasks();

    fixture.componentInstance.passwordForm.setValue({
      next: 'NewSecurePass123!',
      confirm: 'NewSecurePass123!',
    });
    await fixture.componentInstance.updatePassword();
    expect(updateUserSpy).toHaveBeenCalledWith({password: 'NewSecurePass123!'});
    expect(fixture.componentInstance.passwordSaved()).toBe(true);

    fixture.componentInstance.showDeleteInfo.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Account deletion unavailable');
    expect(signOutSpy).not.toHaveBeenCalled();
  });
});
