import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {resolveVokkoApiUrl} from '../../core/api-config';
import {CustomerApiService} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {BookingFlowPage} from './booking-flow-page';

const url = (path: string) => resolveVokkoApiUrl(`/api/v1${path}`);

const MOCK_CATEGORIES = [
  {
    id: 'cat-laundry',
    name: 'Laundry & Dry Cleaning',
    slug: 'laundry-dry-cleaning',
    description: 'Wash, press, and dry clean',
    image_url: null,
    is_active: true,
    subcategories: [
      {id: 'sub-caps', name: 'Caps', slug: 'caps', sort_order: 1, is_active: true},
      {id: 'sub-shirts', name: 'Shirts', slug: 'shirts', sort_order: 2, is_active: true},
      {id: 'sub-trousers', name: 'Trousers', slug: 'trousers', sort_order: 3, is_active: true},
      {id: 'sub-agbada', name: 'Agbada', slug: 'agbada', sort_order: 4, is_active: true},
      {id: 'sub-inactive', name: 'Archived Hats', slug: 'archived', sort_order: 99, is_active: false},
    ],
  },
  {
    id: 'cat-cleaning',
    name: 'Home Cleaning',
    slug: 'home-cleaning',
    description: 'Standard and deep home cleaning',
    image_url: null,
    is_active: true,
    subcategories: [],
  },
];

const MOCK_PRODUCTS = {
  items: [
    {
      id: 'prod-cap',
      $id: 'prod-cap',
      name: 'Cap',
      slug: 'cap',
      description: 'Structured baseball or native cap',
      default_unit: 'piece',
      base_price_kobo: 50000,
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-caps', name: 'Caps', slug: 'caps'},
    },
    {
      id: 'prod-hat',
      $id: 'prod-hat',
      name: 'Hat',
      slug: 'hat',
      description: 'Fedora or sun hat care',
      default_unit: 'piece',
      base_price_kobo: 70000,
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-caps', name: 'Caps', slug: 'caps'},
    },
    {
      id: 'prod-shirt',
      $id: 'prod-shirt',
      name: 'Classic Shirt',
      slug: 'classic-shirt',
      description: 'Button-down shirt wash & iron',
      default_unit: 'piece',
      base_price_kobo: 80000,
      supported_operations: ['wash_and_iron', 'iron', 'dry_clean'],
      colors: ['Black', 'White', 'Blue'],
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-shirts', name: 'Shirts', slug: 'shirts'},
    },
    {
      id: 'prod-trouser',
      $id: 'prod-trouser',
      name: 'Dress Trouser',
      slug: 'dress-trouser',
      description: 'Trousers press & care',
      default_unit: 'piece',
      base_price_kobo: 100000,
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-trousers', name: 'Trousers', slug: 'trousers'},
    },
    {
      id: 'prod-agbada',
      $id: 'prod-agbada',
      name: '3-Piece Agbada',
      slug: '3-piece-agbada',
      description: 'Full ceremonial Agbada cleaning',
      default_unit: 'set',
      base_price_kobo: 300000,
      is_active: true,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-agbada', name: 'Agbada', slug: 'agbada'},
    },
    {
      id: 'prod-archived',
      $id: 'prod-archived',
      name: 'Inactive Discontinued Garment',
      slug: 'inactive-garment',
      is_active: false,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-caps', name: 'Caps', slug: 'caps'},
    },
    {
      id: 'prod-home-clean',
      $id: 'prod-home-clean',
      name: 'Standard Home Cleaning',
      slug: 'standard-home-cleaning',
      description: 'Full home cleaning',
      default_unit: 'session',
      base_price_kobo: 1500000,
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

  async function flushInitialCatalogueRequests(): Promise<void> {
    const catReq = httpMock.expectOne(url('/customer/categories'));
    catReq.flush(MOCK_CATEGORIES);

    const prodReq = httpMock.expectOne((req) => req.url === url('/customer/products'));
    prodReq.flush(MOCK_PRODUCTS);

    const svcReq = httpMock.expectOne(url('/customer/services'));
    svcReq.flush([]);

    await store.ensureCatalogueLoaded();
  }

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BookingFlowPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(CustomerApiService);
    store = TestBed.inject(VokkoStore);
    router = TestBed.inject(Router);

    api.setSession({
      accessToken: 'test-token',
      refreshToken: 'test-refresh',
      expiresAt: '2030-01-01T00:00:00.000Z',
      user: {
        id: 'user-1',
        email: 'customer@blimi.test',
        role: 'customer',
        accountStatus: 'active',
        emailVerified: true,
        phoneVerified: true,
      },
    });
    store.isAuthenticated.set(true);
    store.addAddress({
      label: 'Home',
      street: '14 Adeola Odeku St',
      area: 'Victoria Island',
      city: 'Lagos',
      instructions: '',
      isDefault: true,
      backendAddressId: 'addr-1',
    });
  });

  afterEach(() => {
    localStorage.clear();
    httpMock.verify();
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
    (shirtCard.querySelector('button[aria-expanded]') as HTMLButtonElement).click();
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
    httpMock.expectNone(url('/customer/products'));
    httpMock.expectNone(url('/customer/categories'));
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

    // Wait past debounce threshold -> fires single debounced query to /api/v1/customer/products
    await new Promise((r) => setTimeout(r, 320));
    const searchReq = httpMock.expectOne(
      (req) =>
        req.url === url('/customer/products') &&
        req.params.get('search') === 'Agbada' &&
        req.params.get('categoryId') === 'cat-laundry',
    );
    searchReq.flush({items: [MOCK_PRODUCTS.items[4]], pagination: {page: 1, limit: 50, total: 1, totalPages: 1}});

    // Empty results state for non-matching query
    searchInput.value = 'NonexistentGarmentXYZ';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.textContent).toContain('No matching items found');

    await new Promise((r) => setTimeout(r, 320));
    const emptySearchReq = httpMock.expectOne(
      (req) =>
        req.url === url('/customer/products') &&
        req.params.get('search') === 'NonexistentGarmentXYZ',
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
    const failedPost = httpMock.expectOne(url('/customer/orders'));
    failedPost.flush({message: 'Server busy'}, {status: 503, statusText: 'Service Unavailable'});
    await pFail;
    fixture2.detectChanges();
    expect(component.submitError()).toBeTruthy();
    expect(store.activeDraftSelectionSummary().totalItemCount).toBe(13);

    // Second submission succeeds and deduplicates rapid double clicks
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const p1 = component.findProviders();
    const p2 = component.findProviders();

    const orderPost = httpMock.expectOne(url('/customer/orders'));
    expect(orderPost.request.method).toBe('POST');
    expect(orderPost.request.body.categoryId).toBe('cat-laundry');
    expect(orderPost.request.body.subcategoryId).toBeUndefined();
    expect(orderPost.request.body.items).toEqual([
      {productId: 'prod-cap', quantity: 10},
      {
        productId: 'prod-shirt',
        quantity: 3,
        serviceOperation: 'wash_and_iron',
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

    await new Promise((r) => setTimeout(r, 0));
    const matchGet = httpMock.expectOne(url('/customer/orders/ord-123/matches'));
    matchGet.flush([]);

    await Promise.all([p1, p2]);
    expect(navSpy).toHaveBeenCalledWith(['/requests', 'ord-123', 'offers']);
  });

  it('caches only public catalogue data, recovers via retry on error, and keeps non-itemized cleaning budget flow intact', async () => {
    const fixture = TestBed.createComponent(BookingFlowPage);
    fixture.detectChanges();

    httpMock
      .expectOne(url('/customer/categories'))
      .flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    httpMock
      .expectOne((req) => req.url === url('/customer/products'))
      .flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    httpMock.expectOne(url('/customer/services')).flush([]);

    // Safe GET requests automatically retry once after 600ms on transient 503 errors
    await new Promise((r) => setTimeout(r, 650));
    httpMock
      .expectOne(url('/customer/categories'))
      .flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    httpMock
      .expectOne((req) => req.url === url('/customer/products'))
      .flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});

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
