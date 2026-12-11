import {
  buildOrderItemNotes,
  buildOrderPayloadItems,
  computeCategorySelectionSummary,
  computeSelectedItemQuantity,
  getVariationBreakdown,
  isItemizedServiceCategory,
  matchesCatalogueSearchQuery,
  resolveProductVariationGroup,
  resolveSingleOrderSubcategoryId,
  sanitizeItemQuantity,
} from './catalogue-variations';
import {CustomerProductRow} from './customer-api.models';
import {SelectedOrderItem, ServiceCategory, ServiceItem, ServiceSubcategory} from './models';

function makeProduct(
  overrides: Partial<CustomerProductRow> & {id: string; name: string},
): CustomerProductRow {
  return {
    $id: overrides.id,
    slug: overrides.slug ?? overrides.name.toLowerCase().replace(/\s+/g, '-'),
    category: {id: 'cat-laundry', name: 'Laundry', slug: 'laundry'},
    subcategory: null,
    ...overrides,
  };
}

function makeService(overrides: Partial<ServiceItem> & {id: string; name: string}): ServiceItem {
  return {
    categoryId: 'cat-laundry',
    shortDescription: 'Laundry item',
    durationEstimate: '24 hours',
    image: '',
    questions: [],
    backendProductId: overrides.id,
    backendCategoryId: 'cat-laundry',
    ...overrides,
  };
}

describe('catalogue-variations', () => {
  it('returns undefined when backend product omits variation options (no invented client variations)', () => {
    expect(resolveProductVariationGroup(makeProduct({id: 'p-shirt', name: 'Shirts'}))).toBeUndefined();
    expect(resolveProductVariationGroup(makeProduct({id: 'p-cap', name: 'Caps'}))).toBeUndefined();
    expect(resolveProductVariationGroup(makeProduct({id: 'p-trouser', name: 'Trousers'}))).toBeUndefined();
    expect(resolveProductVariationGroup(makeProduct({id: 'p-agbada', name: 'Agbada'}))).toBeUndefined();
  });

  it('extracts backend-provided variation options when present on API product row', () => {
    const shirtWithColours = resolveProductVariationGroup(
      makeProduct({
        id: 'p-shirt',
        name: 'Classic Shirt',
        colors: ['Black', 'White', 'Blue'],
      }),
    );
    expect(shirtWithColours).toEqual({
      id: 'colour',
      label: 'Colour',
      source: 'catalogue',
      options: [
        {id: 'black', label: 'Black', swatchHex: '#111113'},
        {id: 'white', label: 'White', swatchHex: '#FFFFFF'},
        {id: 'blue', label: 'Blue', swatchHex: '#2563EB'},
      ],
    });

    const nativeWithSizes = resolveProductVariationGroup(
      makeProduct({
        id: 'p-native',
        name: 'Native wears',
        sizes: ['Standard', '3-Piece'],
      }),
    );
    expect(nativeWithSizes).toEqual({
      id: 'size',
      label: 'Size',
      source: 'catalogue',
      options: [
        {id: 'standard', label: 'Standard', swatchHex: undefined},
        {id: '3_piece', label: '3-Piece', swatchHex: undefined},
      ],
    });
  });

  it('matches search queries across product name, description, subcategory name, and keywords', () => {
    const agbada = makeService({
      id: 'p-agbada',
      name: '3-Piece Agbada',
      subcategoryId: 'sub-agbada',
      subcategoryName: 'Agbada',
      shortDescription: 'Ceremonial robe wash and press',
      keywords: ['senator', 'babanriga'],
    });
    expect(matchesCatalogueSearchQuery(agbada, 'agbada')).toBe(true);
    expect(matchesCatalogueSearchQuery(agbada, 'ceremonial')).toBe(true);
    expect(matchesCatalogueSearchQuery(agbada, 'babanriga')).toBe(true);
    expect(matchesCatalogueSearchQuery(agbada, 'denim')).toBe(false);
  });

  it('resolves single shared subcategoryId or undefined across mixed-subcategory selections', () => {
    const servicesMap = new Map<string, ServiceItem>([
      ['p-cap', makeService({id: 'p-cap', name: 'Cap', subcategoryId: 'sub-caps'})],
      ['p-hat', makeService({id: 'p-hat', name: 'Hat', subcategoryId: 'sub-caps'})],
      ['p-shirt', makeService({id: 'p-shirt', name: 'Shirt', subcategoryId: 'sub-shirts'})],
    ]);

    const sameSubItems: SelectedOrderItem[] = [
      {
        serviceId: 'p-cap',
        productId: 'p-cap',
        categoryId: 'cat-laundry',
        productName: 'Cap',
        quantity: 2,
        variationQuantities: {},
      },
      {
        serviceId: 'p-hat',
        productId: 'p-hat',
        categoryId: 'cat-laundry',
        productName: 'Hat',
        quantity: 1,
        variationQuantities: {},
      },
    ];
    expect(resolveSingleOrderSubcategoryId(sameSubItems, servicesMap)).toBe('sub-caps');

    const mixedSubItems: SelectedOrderItem[] = [
      ...sameSubItems,
      {
        serviceId: 'p-shirt',
        productId: 'p-shirt',
        categoryId: 'cat-laundry',
        productName: 'Shirt',
        quantity: 3,
        variationQuantities: {},
      },
    ];
    expect(resolveSingleOrderSubcategoryId(mixedSubItems, servicesMap)).toBeUndefined();
  });

  it('recognizes itemized categories by category metadata, subcategories, or products', () => {
    const laundryCat: ServiceCategory = {
      id: 'cat-laundry',
      slug: 'laundry-dry-cleaning',
      name: 'Laundry & Dry Cleaning',
      shortDescription: 'Wash and press',
      icon: 'local_laundry_service',
      image: '',
    };
    const subs: ServiceSubcategory[] = [
      {id: 'sub-caps', categoryId: 'cat-laundry', name: 'Caps'},
    ];
    expect(isItemizedServiceCategory(laundryCat, [], subs)).toBe(true);
  });

  it('sanitizes invalid, negative, fractional, and oversized quantities safely', () => {
    expect(sanitizeItemQuantity(-5)).toBe(0);
    expect(sanitizeItemQuantity(0)).toBe(0);
    expect(sanitizeItemQuantity(Number.NaN)).toBe(0);
    expect(sanitizeItemQuantity('abc')).toBe(0);
    expect(sanitizeItemQuantity(3.9)).toBe(3);
    expect(sanitizeItemQuantity(2500)).toBe(999);
  });

  it('computes totals across multiple items and backend variation splits accurately', () => {
    const shirtGroup = resolveProductVariationGroup(
      makeProduct({id: 'p-shirt', name: 'Shirts', colors: ['Black', 'White', 'Blue']}),
    )!;
    const caps = makeService({
      id: 'p-cap',
      name: 'Caps',
      subcategoryId: 'sub-caps',
      subcategoryName: 'Caps',
      startingPrice: 500,
    });
    const shirts = makeService({
      id: 'p-shirt',
      name: 'Shirts',
      subcategoryId: 'sub-shirts',
      subcategoryName: 'Shirts',
      startingPrice: 800,
      variationGroup: shirtGroup,
    });
    const trousers = makeService({
      id: 'p-trouser',
      name: 'Trousers',
      subcategoryId: 'sub-trousers',
      subcategoryName: 'Trousers',
      startingPrice: 1000,
    });

    const servicesMap = new Map<string, ServiceItem>([
      [caps.id, caps],
      [shirts.id, shirts],
      [trousers.id, trousers],
    ]);

    const selections: SelectedOrderItem[] = [
      {
        serviceId: 'p-cap',
        productId: 'p-cap',
        categoryId: 'cat-laundry',
        subcategoryId: 'sub-caps',
        subcategoryName: 'Caps',
        productName: 'Caps',
        estimatedUnitPrice: 500,
        quantity: 10,
        variationQuantities: {},
      },
      {
        serviceId: 'p-shirt',
        productId: 'p-shirt',
        categoryId: 'cat-laundry',
        subcategoryId: 'sub-shirts',
        subcategoryName: 'Shirts',
        productName: 'Shirts',
        estimatedUnitPrice: 800,
        quantity: 6,
        variationQuantities: {black: 2, white: 3, blue: 1},
      },
      {
        serviceId: 'p-trouser',
        productId: 'p-trouser',
        categoryId: 'cat-laundry',
        subcategoryId: 'sub-trousers',
        subcategoryName: 'Trousers',
        productName: 'Trousers',
        estimatedUnitPrice: 1000,
        quantity: 2,
        variationQuantities: {},
      },
    ];

    expect(computeSelectedItemQuantity(selections[1], shirtGroup)).toBe(6);
    expect(getVariationBreakdown(selections[1], shirtGroup).map((v) => [v.label, v.quantity])).toEqual([
      ['Black', 2],
      ['White', 3],
      ['Blue', 1],
    ]);

    const summary = computeCategorySelectionSummary(selections, servicesMap);
    expect(summary.distinctItemCount).toBe(3);
    expect(summary.totalItemCount).toBe(18);
    expect(summary.lines[0].subcategoryName).toBe('Caps');
    expect(summary.estimatedSubtotal).toBe(10 * 500 + 6 * 800 + 2 * 1000);
    expect(summary.hasCompletePricing).toBe(true);

    const payload = buildOrderPayloadItems(selections, servicesMap);
    expect(payload).toEqual([
      {productId: 'p-cap', quantity: 10},
      {
        productId: 'p-shirt',
        quantity: 6,
        notes: 'Colour: Black × 2, White × 3, Blue × 1',
      },
      {productId: 'p-trouser', quantity: 2},
    ]);
    expect(buildOrderItemNotes(selections[1], shirtGroup)).toBe('Colour: Black × 2, White × 3, Blue × 1');
  });
});
