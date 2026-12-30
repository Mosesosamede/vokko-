import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter, Router} from '@angular/router';
import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {BookingFlowPage} from './booking-flow-page';
import {VokkoStore} from '../../core/vokko-store';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {GETCustomerCategoriesResponse, GETCustomerProductsResponse} from '../../core/customer-api.models';

const MOCK_CATEGORIES: GETCustomerCategoriesResponse = [
  {
    id: 'cat-laundry',
    name: 'Laundry & Dry Cleaning',
    slug: 'laundry-dry-cleaning',
    subcategories: [
      {
        id: 'sub-caps',
        name: 'Caps',
        slug: 'caps',
        is_active: true,
      },
      {
        id: 'sub-shirts',
        name: 'Shirts',
        slug: 'shirts',
        is_active: true,
      },
      {
        id: 'sub-agbada',
        name: 'Agbada',
        slug: 'agbada',
        is_active: true,
      },
      {
        id: 'sub-archived',
        name: 'Archived Hats',
        slug: 'archived',
        is_active: false,
      },
    ],
  },
  {
    id: 'cat-cleaning',
    name: 'Home Cleaning',
    slug: 'home-cleaning',
    subcategories: [],
  },
];

const MOCK_PRODUCTS: GETCustomerProductsResponse = {
  items: [
    {
      $id: 'prod-cap',
      id: 'prod-cap',
      name: 'Cap',
      productName: 'Cap',
      default_unit: 'Piece',
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry', slug: 'laundry'},
      subcategory: {id: 'sub-caps', name: 'Caps', slug: 'caps'},
    },
    {
      $id: 'prod-hat',
      id: 'prod-hat',
      name: 'Hat',
      productName: 'Hat',
      default_unit: 'Piece',
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry', slug: 'laundry'},
      subcategory: {id: 'sub-caps', name: 'Caps', slug: 'caps'},
    },
    {
      $id: 'prod-shirt',
      id: 'prod-shirt',
      name: 'Classic Shirt',
      productName: 'Classic Shirt',
      default_unit: 'Piece',
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry', slug: 'laundry'},
      subcategory: {id: 'sub-shirts', name: 'Shirts', slug: 'shirts'},
      colours: ['Black', 'White'],
    },
    {
      $id: 'prod-inactive',
      id: 'prod-inactive',
      name: 'Inactive Discontinued Garment',
      productName: 'Inactive Discontinued Garment',
      default_unit: 'Piece',
      is_active: false,
      category: {id: 'cat-laundry', name: 'Laundry', slug: 'laundry'},
      subcategory: {id: 'sub-shirts', name: 'Shirts', slug: 'shirts'},
    },
    {
      $id: 'prod-agbada',
      id: 'prod-agbada',
      name: '3-Piece Agbada',
      productName: '3-Piece Agbada',
      default_unit: 'Set',
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry', slug: 'laundry'},
      subcategory: {id: 'sub-agbada', name: 'Agbada', slug: 'agbada'},
    },
    {
      $id: 'prod-home-clean',
      id: 'prod-home-clean',
      name: 'Deep Home Cleaning',
      productName: 'Deep Home Cleaning',
      default_unit: 'Room',
      is_active: true,
      category: {id: 'cat-cleaning', name: 'Home Cleaning', slug: 'home-cleaning'},
      subcategory: null,
    },
  ],
  pagination: {page: 1, limit: 100, total: 7, totalPages: 1},
};

describe('BookingFlowPage catalogue subcategories, popup selection, search, and order submission', () => {
  let httpMock: HttpTestingController;
  let store: VokkoStore;
  let api: CustomerApiService;
  let router: Router;

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function flushInitialCatalogueRequests(): Promise<void> {
    await flushMicrotasks();
    const catReq = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_categories');
    catReq.flush(MOCK_CATEGORIES);

    const prodReq = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_products');
    prodReq.flush(MOCK_PRODUCTS);

    const svcReq = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'discover_services');
    svcReq.flush([]);

    await store.ensureCatalogueLoaded();
  }

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BookingFlowPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: VOKKO_ENVIRONMENT,
          useValue: {
            vokkoApiBaseUrl: 'https://fkgnsdevzelldfnphelr.supabase.co/functions/v1',
            supabaseUrl: 'https://fkgnsdevzelldfnphelr.supabase.co',
            supabasePublishableKey: 'sb_publishable_test_key',
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(CustomerApiService);
    store = TestBed.inject(VokkoStore);
    router = TestBed.inject(Router);
    await api.initializeSession();

    const auth = (api as unknown as {supabase: SupabaseClient}).supabase.auth;
    const mockSession = {
      access_token: 'test-token',
      refresh_token: 'test-refresh',
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'user-1',
        email: 'customer@blimi.test',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {},
      },
    } as unknown as Session;
    vi.spyOn(auth, 'getSession').mockResolvedValue({
      data: {session: mockSession},
      error: null,
    } as never);
    vi.spyOn(auth, 'setSession').mockResolvedValue({
      data: {user: mockSession.user, session: mockSession},
      error: null,
    } as never);
    await api.setSessionFromTokens('test-token', 'test-refresh');
    store.isAuthenticated.set(true);
    store.addAddress({
      label: 'Home',
      street: '14 Adeola Odeku St',
      area: 'Victoria Island',
      city: 'Lagos',
      instructions: '',
      latitude: 6.4281734,
      longitude: 3.4219582,
      isDefault: true,
      backendAddressId: 'addr-1',
    });
  });

  afterEach(() => {
    localStorage.clear();
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('displays active subcategories, opens popup modal per subcategory, preserves multi-subcategory selections, and removes at zero', async () => {
    const fixture = TestBed.createComponent(BookingFlowPage);
    fixture.detectChanges();
    await flushInitialCatalogueRequests();

    store.initBookingDraft({categoryId: 'cat-laundry', reset: true});
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    // 1. Displays active subcategories only (hides inactive subcategories)
    const subGrid = host.querySelector('[data-testid="subcategory-grid"]') as HTMLElement;
    expect(subGrid).not.toBeNull();
    expect(subGrid.textContent).toContain('Caps');
    expect(subGrid.textContent).toContain('Shirts');
    expect(subGrid.textContent).toContain('Agbada');
    expect(subGrid.textContent).not.toContain('Archived Hats');

    // 2. Clicking Caps opens SubcategoryProductsModal showing only Caps items (Cap, Hat)
    const capsSubCard = subGrid.querySelector('[data-subcategory-id="sub-caps"]') as HTMLButtonElement;
    capsSubCard.click();
    fixture.detectChanges();

    const capsModal = host.querySelector('[data-testid="subcategory-products-modal"]') as HTMLElement;
    expect(capsModal).not.toBeNull();
    expect(capsModal.textContent).toContain('Cap');
    expect(capsModal.textContent).toContain('Hat');
    expect(capsModal.textContent).not.toContain('Classic Shirt');
    expect(capsModal.textContent).not.toContain('Inactive Discontinued Garment');

    // Select 10 Caps inside popup
    const capItemCard = capsModal.querySelector('[data-modal-item-id="prod-cap"]') as HTMLElement;
    (capItemCard.querySelector('button[aria-label="Add Cap"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const capInput = capItemCard.querySelector('input[aria-label="Cap quantity"]') as HTMLInputElement;
    capInput.value = '10';
    capInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Close modal -> selections preserved and shown on Caps tile
    (capsModal.querySelector('button[aria-label="Close items popup"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="subcategory-products-modal"]')).toBeNull();
    expect(capsSubCard.textContent).toContain('10 selected');

    // 3. Open Shirts subcategory -> select 2 Black + 1 White from backend-provided colour variations
    const shirtsSubCard = subGrid.querySelector('[data-subcategory-id="sub-shirts"]') as HTMLButtonElement;
    shirtsSubCard.click();
    fixture.detectChanges();

    const shirtsModal = host.querySelector('[data-testid="subcategory-products-modal"]') as HTMLElement;
    const shirtCard = shirtsModal.querySelector('[data-modal-item-id="prod-shirt"]') as HTMLElement;
    (shirtCard.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    const blackInc = shirtCard.querySelector(
      'button[aria-label="Increase Black Classic Shirt quantity"]',
    ) as HTMLButtonElement;
    blackInc.click();
    fixture.detectChanges();
    blackInc.click();
    fixture.detectChanges();

    const whiteInc = shirtCard.querySelector(
      'button[aria-label="Increase White Classic Shirt quantity"]',
    ) as HTMLButtonElement;
    whiteInc.click();
    fixture.detectChanges();

    expect(shirtCard.textContent).toContain('Total: 3');
    (shirtsModal.querySelector('button[aria-label="Close items popup"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    // Running summary updates immediately across both subcategories
    const summary = host.querySelector('[data-testid="selection-summary"]') as HTMLElement;
    expect(summary.textContent).toContain('13 items across 2 types');
    expect(summary.textContent).toContain('Caps');
    expect(summary.textContent).toContain('Cap');
    expect(summary.textContent).toContain('Shirts');
    expect(summary.textContent).toContain('Black: 2');
    expect(summary.textContent).toContain('White: 1');

    // Removing Cap via summary remove button sets selection count cleanly
    (summary.querySelector('button[aria-label="Remove Cap"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(summary.textContent).toContain('3 items across 1 type');
    expect(summary.textContent).not.toContain('Cap × 10');

    // Zero redundant catalogue reloads during selection edits
    httpMock.expectNone((req) => req.url === url('/marketplace') && req.body?.action === 'list_products');
    httpMock.expectNone((req) => req.url === url('/marketplace') && req.body?.action === 'list_categories');
  });

  it('supports responsive catalogue search with parent subcategory identification, direct add, and debounced server query', async () => {
    const fixture = TestBed.createComponent(BookingFlowPage);
    fixture.detectChanges();
    await flushInitialCatalogueRequests();

    store.initBookingDraft({categoryId: 'cat-laundry', reset: true});
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const searchInput = host.querySelector('#category-item-search') as HTMLInputElement;
    expect(searchInput.placeholder).toBe('Search clothes, e.g. Agbada');

    searchInput.value = 'Agbada';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Instant local match appears showing parent subcategory and direct Add control
    const agbadaResult = host.querySelector('[data-item-id="prod-agbada"]') as HTMLElement;
    expect(agbadaResult).not.toBeNull();
    expect(agbadaResult.textContent).toContain('3-Piece Agbada');
    expect(agbadaResult.textContent).toContain('Agbada');

    (agbadaResult.querySelector('button[aria-label="Add 3-Piece Agbada"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const summary = host.querySelector('[data-testid="selection-summary"]') as HTMLElement;
    expect(summary.textContent).toContain('1 item across 1 type');
    expect(summary.textContent).toContain('3-Piece Agbada');

    // Wait past debounce threshold -> fires single debounced query to /marketplace
    await new Promise((r) => setTimeout(r, 320));
    await flushMicrotasks();
    const searchReq = httpMock.expectOne(
      (req) =>
        req.url === url('/marketplace') &&
        req.body?.action === 'list_products' &&
        req.body?.search === 'Agbada' &&
        req.body?.categoryId === 'cat-laundry',
    );
    searchReq.flush({items: [MOCK_PRODUCTS.items[4]], pagination: {page: 1, limit: 50, total: 1, totalPages: 1}});

    // Empty results state for non-matching query
    searchInput.value = 'NonexistentGarmentXYZ';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.textContent).toContain('No matching items found');

    await new Promise((r) => setTimeout(r, 320));
    await flushMicrotasks();
    const emptySearchReq = httpMock.expectOne(
      (req) =>
        req.url === url('/marketplace') &&
        req.body?.action === 'list_products' &&
        req.body?.search === 'NonexistentGarmentXYZ',
    );
    emptySearchReq.flush({items: [], pagination: {page: 1, limit: 50, total: 0, totalPages: 1}});
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    expect(host.textContent).toContain('No matching items found');
  });

  it('preserves draft across navigation, omits subcategoryId when items span multiple subcategories, prevents double-submit, and keeps selections if submission fails', async () => {
    const fixture1 = TestBed.createComponent(BookingFlowPage);
    fixture1.detectChanges();
    await flushInitialCatalogueRequests();

    store.initBookingDraft({categoryId: 'cat-laundry', reset: true});
    store.setDraftItemQuantity(store.getService('prod-cap')!, 10);
    store.setDraftItemVariationQuantity(store.getService('prod-shirt')!, 'black', 2);
    store.setDraftItemVariationQuantity(store.getService('prod-shirt')!, 'white', 1);
    fixture1.destroy();

    const fixture2 = TestBed.createComponent(BookingFlowPage);
    fixture2.detectChanges();
    await fixture2.whenStable();

    expect(store.activeDraftSelectionSummary().totalItemCount).toBe(13);

    const component = fixture2.componentInstance;
    component.completeItemizedStep1();
    component.selectAddressAndAdvance(store.addresses()[0].id);
    component.completeStep3();
    component.chooseTimingPreset('today');
    fixture2.detectChanges();

    const host2 = fixture2.nativeElement as HTMLElement;
    expect(host2.querySelector('#budget-input')).toBeNull();
    expect(host2.textContent).toContain('Provider-calculated item pricing');

    // First failed POST attempt preserves customer selections intact
    const pFail = component.findProviders();
    await flushMicrotasks();
    const failedPost = httpMock.expectOne((req) => req.url === url('/orders') && req.body?.action === 'create_order');
    failedPost.flush({message: 'Server busy'}, {status: 503, statusText: 'Service Unavailable'});
    await pFail;
    fixture2.detectChanges();
    expect(component.submitError()).toBeTruthy();
    expect(store.activeDraftSelectionSummary().totalItemCount).toBe(13);

    // Second submission succeeds and deduplicates rapid double clicks
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const p1 = component.findProviders();
    const p2 = component.findProviders();
    await flushMicrotasks();

    const orderPost = httpMock.expectOne((req) => req.url === url('/orders') && req.body?.action === 'create_order');
    expect(orderPost.request.method).toBe('POST');
    expect(orderPost.request.body.categoryId).toBe('cat-laundry');
    expect(orderPost.request.body.subcategoryId).toBeUndefined();
    expect(orderPost.request.body.latitude).toBe(6.4281734);
    expect(orderPost.request.body.longitude).toBe(3.4219582);
    expect(orderPost.request.body.items).toEqual([
      {productId: 'prod-cap', quantity: 10},
      {
        productId: 'prod-shirt',
        quantity: 3,
        notes: 'Colour: Black × 2, White × 1',
      },
    ]);

    orderPost.flush({
      id: 'ord-123',
      $id: 'ord-123',
      order_reference: 'ORD-123',
      items: [],
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
    });

    await flushMicrotasks();
    const matchGet = httpMock.expectOne((req) => req.url === url('/orders') && req.body?.action === 'get_order_matches' && req.body?.id === 'ord-123');
    matchGet.flush([]);

    await Promise.all([p1, p2]);
    expect(navSpy).toHaveBeenCalledWith(['/requests', 'ord-123', 'offers']);
  });

  it('caches only public catalogue data, recovers via retry on error, and keeps non-itemized cleaning budget flow intact', async () => {
    const fixture = TestBed.createComponent(BookingFlowPage);
    fixture.detectChanges();
    await flushMicrotasks();

    const catReq1 = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_categories');
    catReq1.flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    const prodReq1 = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_products');
    prodReq1.flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'discover_services').flush([]);

    // Safe GET requests automatically retry twice with exponential backoff (600ms, 1200ms) on transient 503 errors
    await new Promise((r) => setTimeout(r, 650));
    await flushMicrotasks();
    const catReq2 = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_categories');
    catReq2.flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    const prodReq2 = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_products');
    prodReq2.flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});

    await new Promise((r) => setTimeout(r, 1250));
    await flushMicrotasks();
    const catReq3 = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_categories');
    catReq3.flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    const prodReq3 = httpMock.expectOne((req) => req.url === url('/marketplace') && req.body?.action === 'list_products');
    prodReq3.flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});

    await new Promise((r) => setTimeout(r, 0));
    expect(store.catalogueStatus()).toBe('error');

    fixture.componentInstance.retryCatalogueLoad();
    await flushInitialCatalogueRequests();
    expect(store.catalogueStatus()).toBe('ready');

    // Public cache contains categories/subcategories/services only (no auth/wallet/PII)
    const cachedRaw = localStorage.getItem('blimi_public_catalogue_cache_v1');
    expect(cachedRaw).not.toBeNull();
    expect(cachedRaw).not.toContain('test-token');
    expect(cachedRaw).not.toContain('customer@blimi.test');

    // Non-itemized Home Cleaning retains budget controls
    fixture.componentInstance.selectCategory('cat-cleaning');
    fixture.componentInstance.selectServiceAndAdvance('prod-home-clean');
    fixture.componentInstance.selectAddressAndAdvance(store.addresses()[0].id);
    fixture.componentInstance.completeStep3();
    fixture.componentInstance.chooseTimingPreset('today');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('#budget-input')).not.toBeNull();
  });
});

function url(path: string): string {
  return `https://fkgnsdevzelldfnphelr.supabase.co/functions/v1${path}`;
}
