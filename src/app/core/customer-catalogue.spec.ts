import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {FunctionsHttpError, type Session, type SupabaseClient} from '@supabase/supabase-js';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CustomerApiError, CustomerApiService, VOKKO_ENVIRONMENT} from './customer-api.service';
import {VokkoStore} from './vokko-store';

const SUPABASE_URL = 'https://fkgnsdevzelldfnphelr.supabase.co';
const API_BASE = `${SUPABASE_URL}/functions/v1`;

describe('customer-catalogue Edge Function integration', () => {
  let httpMock: HttpTestingController;
  let api: CustomerApiService;
  let store: VokkoStore;
  let supabase: SupabaseClient;
  let invokeSpy: ReturnType<typeof vi.spyOn>;

  function buildSession(accessToken = 'valid-token', refreshToken = 'valid-refresh'): Session {
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 3600,
      expires_at: Math.floor(new Date('2030-01-01T00:00:00.000Z').getTime() / 1000),
      token_type: 'bearer',
      user: {
        id: 'cust-cat-1',
        email: 'catalogue@vokko.ng',
        app_metadata: {role: 'customer', account_status: 'active'},
        user_metadata: {},
        aud: 'authenticated',
        created_at: '',
      },
    } as unknown as Session;
  }

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: VOKKO_ENVIRONMENT,
          useValue: {
            vokkoApiBaseUrl: API_BASE,
            supabaseUrl: SUPABASE_URL,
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
    await api.initializeSession();
    supabase = (api as unknown as {supabase: SupabaseClient}).supabase;

    const initialSession = buildSession();
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: {session: initialSession},
      error: null,
    } as never);
    vi.spyOn(supabase.auth, 'setSession').mockResolvedValue({
      data: {user: initialSession.user, session: initialSession},
      error: null,
    } as never);
    await api.setSessionFromTokens('valid-token', 'valid-refresh');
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

  it('invokes all 8 customer-catalogue operations with exact action payloads and parses responses', async () => {
    invokeSpy = vi.fn(
      async (_fnName: string, opts?: {body?: unknown}) => {
        const body = (opts?.body ?? {}) as Record<string, unknown>;
        switch (body['action']) {
          case 'get_service_groups':
            return {
              data: {
                service_groups: [{id: 'grp-1', name: 'Laundry & Dry Cleaning', slug: 'laundry', is_active: true}],
              },
              error: null,
            };
          case 'get_service_categories':
            return {
              data: {
                service_categories: [
                  {id: 'cat-1', service_group_id: 'grp-1', name: 'Laundry & Dry Cleaning', slug: 'laundry'},
                ],
              },
              error: null,
            };
          case 'get_subcategories':
            return {
              data: {
                subcategories: [
                  {id: 'sub-1', category_id: 'cat-1', name: 'Suits & Formal Wear', slug: 'suits', is_active: true},
                ],
              },
              error: null,
            };
          case 'get_catalogue_products': {
            const page = Number(body['page'] ?? 1);
            return {
              data: {
                items: [
                  {
                    id: page === 1 ? 'prod-1' : 'prod-2',
                    name: page === 1 ? '2-Piece Suit' : 'Trench Coat',
                    category_id: 'cat-1',
                    subcategory_id: 'sub-1',
                    is_active: true,
                  },
                ],
                pagination: {page, limit: Number(body['limit'] ?? 20), total: 2, totalPages: 2},
              },
              error: null,
            };
          }
          case 'get_product_details':
            return {
              data: {
                product: {
                  id: 'prod-1',
                  name: '2-Piece Suit',
                  description: 'Full suit pressing and dry cleaning',
                  category_id: 'cat-1',
                  subcategory_id: 'sub-1',
                  is_active: true,
                },
              },
              error: null,
            };
          case 'get_product_variations':
            return {
              data: {
                variations: [
                  {id: 'var-blk', product_id: 'prod-1', variation_type: 'Colour', name: 'Black', swatch_hex: '#111113', is_active: true},
                  {id: 'var-nvy', product_id: 'prod-1', variation_type: 'Colour', name: 'Navy', swatch_hex: '#1E3A8A', is_active: true},
                ],
              },
              error: null,
            };
          case 'get_service_operations':
            return {
              data: {
                service_operations: [
                  {id: 'op-1', service_group_id: 'grp-1', name: 'Dry Cleaning', slug: 'dry-cleaning', is_active: true},
                ],
              },
              error: null,
            };
          case 'search_catalogue_products':
            return {
              data: {
                items: [{id: 'prod-2', name: 'Trench Coat', category_id: 'cat-1', is_active: true}],
                pagination: {page: 1, limit: 10, total: 1, totalPages: 1},
              },
              error: null,
            };
          default:
            return {data: {}, error: null};
        }
      },
    );
    vi.spyOn(supabase, 'functions', 'get').mockReturnValue({invoke: invokeSpy} as never);

    // 1. get_service_groups
    const groups = await api.getServiceGroups();
    expect(groups).toHaveLength(1);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_service_groups'},
      signal: expect.anything(),
    });

    // 2. get_service_categories
    const categories = await api.getServiceCategories();
    expect(categories).toHaveLength(1);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_service_categories'},
      signal: expect.anything(),
    });

    // 3. get_subcategories
    const subcategories = await api.getSubcategories({category_id: 'cat-1'});
    expect(subcategories).toHaveLength(1);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_subcategories', category_id: 'cat-1'},
      signal: expect.anything(),
    });

    // 4. get_catalogue_products (paginated + filtered)
    const prodPage = await api.getCatalogueProducts({category_id: 'cat-1', page: 1, limit: 20});
    expect(prodPage.items).toHaveLength(1);
    expect(prodPage.pagination?.totalPages).toBe(2);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_catalogue_products', category_id: 'cat-1', page: 1, limit: 20},
      signal: expect.anything(),
    });

    // 5 & 6. get_product_details & get_product_variations via store.loadProductDetails()
    const hydrated = await store.loadProductDetails('prod-1');
    expect(hydrated?.variationGroup?.label).toBe('Colour');
    expect(hydrated?.variationGroup?.options.map((o) => o.label)).toEqual(['Black', 'Navy']);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_product_details', product_id: 'prod-1'},
      signal: expect.anything(),
    });
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_product_variations', product_id: 'prod-1'},
      signal: expect.anything(),
    });

    // 7. get_service_operations
    const ops = await store.loadServiceOperationsForGroup('grp-1');
    expect(ops).toHaveLength(1);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {action: 'get_service_operations', service_group_id: 'grp-1'},
      signal: expect.anything(),
    });

    // 8. search_catalogue_products
    const searchRes = await api.searchCatalogueProducts({
      search: 'Trench',
      category_id: 'cat-1',
      page: 1,
      limit: 10,
    });
    expect(searchRes.items.map((p) => p.name)).toEqual(['Trench Coat']);
    expect(invokeSpy).toHaveBeenCalledWith('customer-catalogue', {
      body: {
        action: 'search_catalogue_products',
        search: 'Trench',
        category_id: 'cat-1',
        page: 1,
        limit: 10,
      },
      signal: expect.anything(),
    });

    // Multi-page ensureCatalogueLoaded fetches page 1 & page 2 cleanly
    const loadPromise = store.ensureCatalogueLoaded(true);
    await new Promise((r) => setTimeout(r, 0));
    httpMock
      .match((r) => r.url === `${API_BASE}/marketplace` && r.body?.action === 'discover_services')
      .forEach((req) => req.flush([]));
    await loadPromise;
    expect(store.services().map((s) => s.id)).toContain('prod-2');
    expect(store.serviceGroups().map((g) => g.id)).toEqual(['grp-1']);
  });

  it('requires an authenticated customer session and refreshes expired tokens on 401 before retrying', async () => {
    const refreshedSession = buildSession('refreshed-token', 'new-refresh');
    let attempt = 0;

    invokeSpy = vi.fn(async () => {
      attempt++;
      if (attempt === 1) {
        return {
          data: null,
          error: new FunctionsHttpError(
            new Response(JSON.stringify({message: 'JWT expired'}), {
              status: 401,
              headers: {'Content-Type': 'application/json'},
            }),
          ),
        };
      }
      return {
        data: {service_groups: [{id: 'grp-refreshed', name: 'Laundry', is_active: true}]},
        error: null,
      };
    });
    vi.spyOn(supabase, 'functions', 'get').mockReturnValue({invoke: invokeSpy} as never);

    const refreshSpy = vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValue({
      data: {user: refreshedSession.user, session: refreshedSession},
      error: null,
    } as never);

    const groups = await api.getServiceGroups();
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(attempt).toBe(2);
    expect(groups.map((g) => g.id)).toEqual(['grp-refreshed']);

    // Unauthenticated call fails fast without invoking Edge Function
    vi.spyOn(supabase.auth, 'signOut').mockResolvedValue({error: null} as never);
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({data: {session: null}, error: null} as never);
    await api.logout();
    invokeSpy.mockClear();

    await expect(api.getServiceGroups()).rejects.toThrowError(CustomerApiError);
    expect(invokeSpy).not.toHaveBeenCalled();
  });
});
