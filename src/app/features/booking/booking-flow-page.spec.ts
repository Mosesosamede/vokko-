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
    subcategories: [],
  },
  {
    id: 'cat-cleaning',
    name: 'Home Cleaning',
    slug: 'home-cleaning',
    description: 'Standard and deep home cleaning',
    image_url: null,
    subcategories: [],
  },
];

const MOCK_PRODUCTS = {
  items: [
    {
      id: 'prod-caps',
      $id: 'prod-caps',
      name: 'Caps',
      slug: 'caps',
      description: 'Caps laundry care',
      default_unit: 'piece',
      base_price_kobo: 50000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-shirts',
      $id: 'prod-shirts',
      name: 'Shirts',
      slug: 'shirts',
      description: 'Shirts wash & iron',
      default_unit: 'piece',
      base_price_kobo: 80000,
      supported_operations: ['wash_and_iron', 'iron', 'dry_clean'],
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-trousers',
      $id: 'prod-trousers',
      name: 'Trousers',
      slug: 'trousers',
      description: 'Trousers press & care',
      default_unit: 'piece',
      base_price_kobo: 100000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-dresses',
      $id: 'prod-dresses',
      name: 'Dresses',
      slug: 'dresses',
      description: 'Dress laundry care',
      default_unit: 'piece',
      base_price_kobo: 150000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-agbada',
      $id: 'prod-agbada',
      name: 'Agbada',
      slug: 'agbada',
      description: 'Agbada specialist cleaning',
      default_unit: 'piece',
      base_price_kobo: 300000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-native',
      $id: 'prod-native',
      name: 'Native wears',
      slug: 'native-wears',
      description: 'Native attire wash & starch',
      default_unit: 'piece',
      base_price_kobo: 180000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-jackets',
      $id: 'prod-jackets',
      name: 'Jackets',
      slug: 'jackets',
      description: 'Jacket dry cleaning',
      default_unit: 'piece',
      base_price_kobo: 220000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: null,
    },
    {
      id: 'prod-home-clean',
      $id: 'prod-home-clean',
      name: 'Standard Home Cleaning',
      slug: 'standard-home-cleaning',
      description: 'Full home cleaning',
      default_unit: 'session',
      base_price_kobo: 1500000,
      category: {id: 'cat-cleaning', name: 'Home Cleaning', slug: 'home-cleaning'},
      subcategory: null,
    },
  ],
  pagination: {page: 1, limit: 100, total: 8, totalPages: 1},
};

describe('BookingFlowPage itemized selection & variations', () => {
  let httpMock: HttpTestingController;
  let store: VokkoStore;
  let api: CustomerApiService;
  let router: Router;

  async function flushInitialCatalogueRequests(): Promise<void> {
    const catReq = httpMock.expectOne(url('/customer/categories'));
    catReq.flush(MOCK_CATEGORIES);

    const prodReq = httpMock.expectOne(
      (req) => req.url === url('/customer/products'),
    );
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

    // Establish an active customer session and default address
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

  it('supports selecting 10 caps, splitting shirts by colour, multi-item totals, removal at zero, and zero extra API calls on quantity edits', async () => {
    const fixture = TestBed.createComponent(BookingFlowPage);
    fixture.detectChanges();
    await flushInitialCatalogueRequests();

    store.initBookingDraft({categoryId: 'cat-laundry', reset: true});
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    // 1. Displays laundry items from catalogue
    expect(host.textContent).toContain('Caps');
    expect(host.textContent).toContain('Shirts');
    expect(host.textContent).toContain('Trousers');
    expect(host.textContent).toContain('Agbada');
    expect(host.textContent).toContain('Jackets');

    // 2. Select 10 caps
    const capsCard = host.querySelector('[data-item-id="prod-caps"]') as HTMLElement;
    const addCapsBtn = capsCard.querySelector('button[aria-label="Add Caps"]') as HTMLButtonElement;
    addCapsBtn.click();
    fixture.detectChanges();

    const capsInput = capsCard.querySelector('input[aria-label="Caps quantity"]') as HTMLInputElement;
    capsInput.value = '10';
    capsInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // 3. Split Shirts into 2 Black and 1 White (Total shirts: 3)
    const shirtsCard = host.querySelector('[data-item-id="prod-shirts"]') as HTMLElement;
    const chooseColourBtn = shirtsCard.querySelector('button[aria-expanded]') as HTMLButtonElement;
    chooseColourBtn.click();
    fixture.detectChanges();

    const blackInc = shirtsCard.querySelector(
      'button[aria-label="Increase Black Shirts quantity"]',
    ) as HTMLButtonElement;
    blackInc.click();
    fixture.detectChanges();
    blackInc.click();
    fixture.detectChanges();

    const whiteInc = shirtsCard.querySelector(
      'button[aria-label="Increase White Shirts quantity"]',
    ) as HTMLButtonElement;
    whiteInc.click();
    fixture.detectChanges();

    expect(shirtsCard.textContent).toContain('Total shirts: 3');

    // Add 1 Blue shirt & 2 Trousers => 10 caps + 4 shirts + 2 trousers = 16 items
    const blueInc = shirtsCard.querySelector(
      'button[aria-label="Increase Blue Shirts quantity"]',
    ) as HTMLButtonElement;
    blueInc.click();
    fixture.detectChanges();

    const trousersCard = host.querySelector('[data-item-id="prod-trousers"]') as HTMLElement;
    const addTrousersBtn = trousersCard.querySelector(
      'button[aria-label="Add Trousers"]',
    ) as HTMLButtonElement;
    addTrousersBtn.click();
    fixture.detectChanges();
    const incTrousersBtn = trousersCard.querySelector(
      'button[aria-label="Increase Trousers quantity"]',
    ) as HTMLButtonElement;
    incTrousersBtn.click();
    fixture.detectChanges();

    const summary = host.querySelector('[data-testid="selection-summary"]') as HTMLElement;
    expect(summary.textContent).toContain('16 items across 3 types');
    expect(summary.textContent).toContain('Black: 2');
    expect(summary.textContent).toContain('White: 1');
    expect(summary.textContent).toContain('Blue: 1');

    // 4. Decrease Blue shirt back to 0 => removed from breakdown; invalid input prevented
    const blueDec = shirtsCard.querySelector(
      'button[aria-label="Decrease Blue Shirts quantity"]',
    ) as HTMLButtonElement;
    blueDec.click();
    fixture.detectChanges();
    expect(summary.textContent).toContain('15 items across 3 types');
    expect(summary.textContent).not.toContain('Blue: 1');

    const updatedCapsInput = host.querySelector(
      'input[aria-label="Caps quantity"]',
    ) as HTMLInputElement;
    updatedCapsInput.value = '-5';
    updatedCapsInput.dispatchEvent(new Event('input'));
    updatedCapsInput.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(store.activeDraftSelectionSummary().lines.some((l) => l.item.serviceId === 'prod-caps')).toBe(
      false,
    );

    // Zero additional catalogue HTTP requests triggered during category/quantity edits
    httpMock.expectNone(url('/customer/products'));
    httpMock.expectNone(url('/customer/categories'));
  });

  it('preserves draft across navigation, submits exact CreateOrderDto payload, and deduplicates double clicks', async () => {
    const fixture1 = TestBed.createComponent(BookingFlowPage);
    fixture1.detectChanges();
    await flushInitialCatalogueRequests();

    store.initBookingDraft({categoryId: 'cat-laundry', reset: true});
    const shirts = store.getService('prod-shirts')!;
    const caps = store.getService('prod-caps')!;
    store.setDraftItemQuantity(caps, 10);
    store.setDraftItemVariationQuantity(shirts, 'black', 2);
    store.setDraftItemVariationQuantity(shirts, 'white', 1);
    fixture1.destroy();

    // Re-open BookingFlowPage (simulating return navigation) without losing draft
    const fixture2 = TestBed.createComponent(BookingFlowPage);
    fixture2.detectChanges();
    await fixture2.whenStable();

    expect(store.activeDraftSelectionSummary().totalItemCount).toBe(13);

    // Walk through steps to Step 5: itemized laundry should NOT show custom budget input
    const component = fixture2.componentInstance;
    component.completeItemizedStep1();
    component.selectAddressAndAdvance(store.addresses()[0].id);
    component.completeStep3();
    component.chooseTimingPreset('today');
    fixture2.detectChanges();
    const host2 = fixture2.nativeElement as HTMLElement;
    expect(host2.querySelector('#budget-input')).toBeNull();
    expect(host2.textContent).toContain('Provider-calculated item pricing');

    // Prevent double-submit when Find providers is clicked twice rapidly
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const p1 = component.findProviders();
    const p2 = component.findProviders();

    const orderPost = httpMock.expectOne(url('/customer/orders'));
    expect(orderPost.request.method).toBe('POST');
    expect(orderPost.request.body.categoryId).toBe('cat-laundry');
    expect(orderPost.request.body.items).toEqual([
      {productId: 'prod-caps', quantity: 10},
      {
        productId: 'prod-shirts',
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
    expect(api.hasLiveSession()).toBe(true);
  });

  it('handles catalogue load error with retry and preserves non-itemized cleaning flow', async () => {
    const fixture = TestBed.createComponent(BookingFlowPage);
    fixture.detectChanges();

    // Simulate failed initial catalogue calls
    httpMock
      .expectOne(url('/customer/categories'))
      .flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    httpMock
      .expectOne((req) => req.url === url('/customer/products'))
      .flush({message: 'Network timeout'}, {status: 503, statusText: 'Service Unavailable'});
    httpMock.expectOne(url('/customer/services')).flush([]);

    await new Promise((r) => setTimeout(r, 0));
    expect(store.catalogueStatus()).toBe('error');

    // Retry loads successfully and non-itemized Home Cleaning retains budget controls
    fixture.componentInstance.retryCatalogueLoad();
    await flushInitialCatalogueRequests();

    expect(store.catalogueStatus()).toBe('ready');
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
