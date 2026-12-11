import {
  buildOrderItemNotes,
  buildOrderPayloadItems,
  computeCategorySelectionSummary,
  computeSelectedItemQuantity,
  getVariationBreakdown,
  resolveProductVariationGroup,
  sanitizeItemQuantity,
} from './catalogue-variations';
import {CustomerProductRow} from './customer-api.models';
import {SelectedOrderItem, ServiceItem} from './models';

function makeProduct(overrides: Partial<CustomerProductRow> & {id: string; name: string}): CustomerProductRow {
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
  it('assigns configurable colour variations only to items configured or carrying API options', () => {
    const shirtGroup = resolveProductVariationGroup(makeProduct({id: 'p-shirt', name: 'Shirts'}));
    const capGroup = resolveProductVariationGroup(makeProduct({id: 'p-cap', name: 'Caps'}));
    const trouserGroup = resolveProductVariationGroup(makeProduct({id: 'p-trouser', name: 'Trousers'}));
    const jacketGroup = resolveProductVariationGroup(makeProduct({id: 'p-jacket', name: 'Jackets'}));
    const agbadaGroup = resolveProductVariationGroup(makeProduct({id: 'p-agbada', name: 'Agbada'}));

    expect(shirtGroup).toBeDefined();
    expect(shirtGroup?.label).toBe('Colour');
    expect(shirtGroup?.options.map((o) => o.label)).toEqual([
      'Black',
      'White',
      'Blue',
      'Other colours',
    ]);

    expect(capGroup).toBeUndefined();
    expect(trouserGroup).toBeUndefined();
    expect(jacketGroup).toBeUndefined();
    expect(agbadaGroup).toBeUndefined();
  });

  it('prefers explicit backend catalogue variation options when provided by API', () => {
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

  it('sanitizes invalid, negative, fractional, and oversized quantities safely', () => {
    expect(sanitizeItemQuantity(-5)).toBe(0);
    expect(sanitizeItemQuantity(0)).toBe(0);
    expect(sanitizeItemQuantity(Number.NaN)).toBe(0);
    expect(sanitizeItemQuantity('abc')).toBe(0);
    expect(sanitizeItemQuantity(3.9)).toBe(3);
    expect(sanitizeItemQuantity(2500)).toBe(999);
  });

  it('computes totals across multiple items and variation splits accurately', () => {
    const shirtGroup = resolveProductVariationGroup(makeProduct({id: 'p-shirt', name: 'Shirts'}))!;
    const caps = makeService({id: 'p-cap', name: 'Caps', startingPrice: 500});
    const shirts = makeService({
      id: 'p-shirt',
      name: 'Shirts',
      startingPrice: 800,
      variationGroup: shirtGroup,
    });
    const trousers = makeService({id: 'p-trouser', name: 'Trousers', startingPrice: 1000});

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
        productName: 'Caps',
        estimatedUnitPrice: 500,
        quantity: 10,
        variationQuantities: {},
      },
      {
        serviceId: 'p-shirt',
        productId: 'p-shirt',
        categoryId: 'cat-laundry',
        productName: 'Shirts',
        estimatedUnitPrice: 800,
        quantity: 6,
        variationQuantities: {black: 2, white: 3, blue: 1},
      },
      {
        serviceId: 'p-trouser',
        productId: 'p-trouser',
        categoryId: 'cat-laundry',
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
