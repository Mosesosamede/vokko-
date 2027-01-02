import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter, Router} from '@angular/router';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {FunctionsHttpError, type Session, type SupabaseClient} from '@supabase/supabase-js';
import {CustomerApiService, VOKKO_ENVIRONMENT} from '../../core/customer-api.service';
import {GETCustomerCategoriesResponse, GETCustomerProductsResponse} from '../../core/customer-api.models';
import {VokkoStore} from '../../core/vokko-store';
import {HomeCleaningPage} from './home-cleaning-page';
import {LaundryPage} from './laundry-page';
import {UpholsteryPage} from './upholstery-page';

const BASE_URL = 'https://fkgnsdevzelldfnphelr.supabase.co';
const API_BASE = `${BASE_URL}/functions/v1`;
const url = (path: string) => `${API_BASE}${path}`;

const SERVICE_GROUPS = [
  {
    id: 'grp-laundry',
    name: 'Laundry & Dry Cleaning',
    slug: 'laundry-dry-cleaning',
    is_active: true,
  },
];

const CATEGORIES: GETCustomerCategoriesResponse = [
  {
    id: 'cat-laundry',
    service_group_id: 'grp-laundry',
    name: 'Laundry & Dry Cleaning',
    slug: 'laundry-dry-cleaning',
    subcategories: [
      {id: 'sub-suits', name: 'Suits & Formal Wear', slug: 'suits-formal', is_active: true},
      {id: 'sub-native', name: 'Native & Traditional Wear', slug: 'native-wear', is_active: true},
    ],
  },
  {
    id: 'cat-home',
    name: 'Home Cleaning',
    slug: 'home-cleaning',
    subcategories: [],
  },
  {
    id: 'cat-upholstery',
    name: 'Sofa & Rug Cleaning',
    slug: 'sofa-rug-upholstery',
    subcategories: [],
  },
];

const PRODUCTS: GETCustomerProductsResponse = {
  items: [
    {
      $id: 'prod-suit',
      id: 'prod-suit',
      name: '2-Piece Suit',
      default_unit: 'Set',
      is_active: true,
      base_price_kobo: 350000,
      category: {id: 'cat-laundry', name: 'Laundry & Dry Cleaning', slug: 'laundry-dry-cleaning'},
      subcategory: {id: 'sub-suits', name: 'Suits & Formal Wear', slug: 'suits-formal'},
      supported_operations: ['dry_clean', 'iron'],
    },
    {
      $id: 'prod-floor',
      id: 'prod-floor',
      name: 'Floor Scrubbing & Mopping',
      default_unit: 'Room',
      is_active: true,
      base_price_kobo: 1200000,
      category: {id: 'cat-home', name: 'Home Cleaning', slug: 'home-cleaning'},
      subcategory: null,
      supported_operations: ['standard', 'stain_treatment'],
    },
    {
      $id: 'prod-sofa',
      id: 'prod-sofa',
      name: 'Fabric Sofa',
      default_unit: 'Seat',
      is_active: true,
      base_price_kobo: 800000,
      category: {id: 'cat-upholstery', name: 'Sofa & Rug Cleaning', slug: 'sofa-rug-upholstery'},
      subcategory: null,
      sizes: ['2-Seater', '3-Seater'],
    },
  ],
  pagination: {page: 1, limit: 50, total: 3, totalPages: 1},
};

describe('Phase 2 catalogue pages', () => {
  let httpMock: HttpTestingController;
  let api: CustomerApiService;
  let store: VokkoStore;
  let router: Router;
  let invokeSpy: ReturnType<typeof vi.spyOn>;
  let catalogueMode: 'ok' | 'error';

  beforeEach(async () => {
    localStorage.clear();
    catalogueMode = 'ok';

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: VOKKO_ENVIRONMENT,
          useValue: {
            vokkoApiBaseUrl: API_BASE,
            supabaseUrl: BASE_URL,
            supabasePublishableKey: 'sb_publishable_test_key',
          },
        },
        CustomerApiService,
        VokkoStore,
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(CustomerApiService);
    store = TestBed.inject(VokkoStore);
    router = TestBed.inject(Router);
    await api.initializeSession();

    const supabase = (api as unknown as {supabase: SupabaseClient}).supabase;
    const auth = supabase.auth;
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

    invokeSpy = vi.fn(
      async (fnName: string, opts?: {body?: unknown}) => {
        if (fnName !== 'customer-catalogue') {
          return {data: null, error: new Error(`Unexpected function ${fnName}`)};
        }
        if (catalogueMode === 'error') {
          return {
            data: null,
            error: new FunctionsHttpError(
              new Response(JSON.stringify({message: 'Catalogue unavailable'}), {
                status: 400,
                headers: {'Content-Type': 'application/json'},
              }),
            ),
          };
        }
        const action = (opts?.body as {action?: string} | undefined)?.action;
        switch (action) {
          case 'get_service_groups':
            return {data: {service_groups: SERVICE_GROUPS}, error: null};
          case 'get_service_categories':
            return {data: {service_categories: CATEGORIES}, error: null};
          case 'get_subcategories':
            return {
              data: {
                subcategories: [
                  {
                    id: 'sub-suits',
                    category_id: 'cat-laundry',
                    name: 'Suits & Formal Wear',
                    slug: 'suits-formal',
                    is_active: true,
                  },
                  {
                    id: 'sub-native',
                    category_id: 'cat-laundry',
                    name: 'Native & Traditional Wear',
                    slug: 'native-wear',
                    is_active: true,
                  },
                ],
              },
              error: null,
            };
          case 'get_catalogue_products':
            return {data: PRODUCTS, error: null};
          case 'get_service_operations':
            return {
              data: {
                service_operations: [
                  {
                    id: 'op-wash-fold',
                    service_group_id: 'grp-laundry',
                    name: 'Wash & Fold',
                    slug: 'wash-and-fold',
                    is_active: true,
                  },
                ],
              },
              error: null,
            };
          default:
            return {data: {}, error: null};
        }
      },
    );
    vi.spyOn(supabase, 'functions', 'get').mockReturnValue({invoke: invokeSpy} as never);

    await api.setSessionFromTokens('test-token', 'test-refresh');
    store.isAuthenticated.set(true);
  });

  afterEach(() => {
    try {
      httpMock.verify();
    } finally {
      localStorage.clear();
      vi.restoreAllMocks();
    }
  });

  async function flushCatalogue(status: 'ok' | 'error' = 'ok'): Promise<void> {
    catalogueMode = status;
    await new Promise((r) => setTimeout(r, 0));
    const svcReqs = httpMock.match(
      (req) => req.url === url('/marketplace') && req.body?.action === 'discover_services',
    );
    for (const svcReq of svcReqs) {
      if (status === 'error') {
        svcReq.flush({message: 'Catalogue unavailable'}, {status: 400, statusText: 'Bad Request'});
      } else {
        svcReq.flush([]);
      }
    }
    await store.ensureCatalogueLoaded();
  }

  it('shows database-driven dry-cleaning subcategories using stable DB IDs on LaundryPage', async () => {
    const fixture = TestBed.createComponent(LaundryPage);
    fixture.detectChanges();
    await flushCatalogue();
    fixture.detectChanges();

    expect(invokeSpy).toHaveBeenCalledWith(
      'customer-catalogue',
      expect.objectContaining({body: expect.objectContaining({action: 'get_service_groups'})}),
    );
    expect(invokeSpy).toHaveBeenCalledWith(
      'customer-catalogue',
      expect.objectContaining({body: expect.objectContaining({action: 'get_service_categories'})}),
    );
    expect(invokeSpy).toHaveBeenCalledWith(
      'customer-catalogue',
      expect.objectContaining({body: expect.objectContaining({action: 'get_catalogue_products'})}),
    );

    const comp = fixture.componentInstance;
    comp.selectTopMode('dry_cleaning');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Suits & Formal Wear');
    expect(el.textContent).toContain('Native & Traditional Wear');

    const suitsBtn = el.querySelector('[data-subcategory-id="sub-suits"]') as HTMLButtonElement;
    expect(suitsBtn).not.toBeNull();

    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    suitsBtn.click();
    fixture.detectChanges();
    comp.confirmGender('men');

    expect(navSpy).toHaveBeenCalledWith(['/book'], {
      queryParams: {
        mode: 'dry_cleaning',
        serviceOption: 'dry-cleaning',
        serviceLabel: 'Dry Cleaning',
        gender: 'men',
        categoryId: 'cat-laundry',
        subcategoryId: 'sub-suits',
      },
    });
  });

  it('shows no pre-matching prices, filters strictly, and persists item notes on HomeCleaningPage', async () => {
    const fixture = TestBed.createComponent(HomeCleaningPage);
    fixture.detectChanges();
    await flushCatalogue();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Floor Cleaning');
    expect(el.textContent).toContain('Window Cleaning');
    expect(el.textContent).toContain('Floor Scrubbing & Mopping');
    expect(el.textContent).not.toContain('From ₦');
    expect(el.textContent).not.toContain('Est. ₦');
    expect(el.textContent).toContain('Priced by matched provider');

    const comp = fixture.componentInstance;
    comp.selectOption(comp.cleaningOptions.find((o) => o.slug === 'window')!);
    fixture.detectChanges();
    expect(el.textContent).toContain('No matching tasks found');
    expect(el.textContent).not.toContain('Floor Scrubbing & Mopping');

    const showAllBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Show all tasks'),
    ) as HTMLButtonElement | undefined;
    expect(showAllBtn).toBeDefined();
    showAllBtn!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const incBtn = Array.from(el.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label') === 'Increase Floor Scrubbing & Mopping',
    ) as HTMLButtonElement | undefined;
    expect(
      incBtn,
      JSON.stringify(Array.from(el.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'))),
    ).toBeDefined();
    incBtn!.click();
    fixture.detectChanges();

    const noteInput = el.querySelector('input[placeholder="Add instructions (optional)"]') as HTMLInputElement;
    expect(noteInput).not.toBeNull();
    noteInput.value = 'Use mild tile cleaner';
    noteInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saved = store.bookingDraft().selectedItemsByCategory['cat-home'];
    expect(saved?.length).toBe(1);
    expect(saved[0].quantity).toBe(1);
    expect(saved[0].estimatedUnitPrice).toBeUndefined();
    expect(saved[0].notes).toBe('Use mild tile cleaner');
  });

  it('renders backend-supplied size variations without pre-matching prices on UpholsteryPage', async () => {
    const fixture = TestBed.createComponent(UpholsteryPage);
    fixture.detectChanges();
    await flushCatalogue();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Fabric Sofa');
    expect(el.textContent).toContain('2-Seater');
    expect(el.textContent).toContain('3-Seater');
    expect(el.textContent).not.toContain('From ₦');
    expect(el.textContent).not.toContain('Est. ₦');

    (el.querySelector('button[aria-label="Increase 3-Seater Fabric Sofa"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const saved = store.bookingDraft().selectedItemsByCategory['cat-upholstery'];
    expect(saved?.length).toBe(1);
    expect(saved[0].variationQuantities).toEqual({'3_seater': 1});
    expect(saved[0].estimatedUnitPrice).toBeUndefined();
  });

  it('shows catalogue error and retry button when loading fails on LaundryPage', async () => {
    catalogueMode = 'error';
    const fixture = TestBed.createComponent(LaundryPage);
    fixture.detectChanges();
    await flushCatalogue('error');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Try again');
  });
});
