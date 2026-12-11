import {
  CustomerProductRow,
  OrderItemInputDto,
  ServiceOperation,
} from './customer-api.models';
import {
  ItemVariationGroup,
  ItemVariationOption,
  SelectedOrderItem,
  ServiceCategory,
  ServiceItem,
} from './models';

export const MAX_ITEM_QUANTITY = 999;

export interface ItemVariationRule {
  id: string;
  match: (slugOrName: string) => boolean;
  group: ItemVariationGroup;
}

const COLOUR_SWATCHES: Record<string, string> = {
  black: '#111113',
  white: '#FFFFFF',
  blue: '#2563EB',
  navy: '#1E3A8A',
  grey: '#6B7280',
  gray: '#6B7280',
  red: '#DC2626',
  green: '#16A34A',
  brown: '#78350F',
  beige: '#D6D3C9',
  cream: '#FEF3C7',
};

// Configurable per-catalogue-item variation rules.
// Only items matched here (or carrying explicit variation options on the backend API payload)
// expose variation selectors. Items such as Caps, Trousers, Jackets stay single-quantity items.
export const ITEM_VARIATION_RULES: ItemVariationRule[] = [
  {
    id: 'shirt-colours',
    match: (text: string) => {
      const normalized = text.toLowerCase();
      return /\b(t-?shirt|tshirt|shirt|shirts|polo)\b/.test(normalized) && !/\bskirt\b/.test(normalized);
    },
    group: {
      id: 'colour',
      label: 'Colour',
      source: 'configured',
      options: [
        {id: 'black', label: 'Black', swatchHex: '#111113'},
        {id: 'white', label: 'White', swatchHex: '#FFFFFF'},
        {id: 'blue', label: 'Blue', swatchHex: '#2563EB'},
        {id: 'other', label: 'Other colours'},
      ],
    },
  },
];

function slugifyOptionId(label: string): string {
  const cleaned = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'option';
}

function normalizeOptionList(raw: unknown): ItemVariationOption[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ItemVariationOption[] = [];

  for (const entry of raw) {
    if (typeof entry === 'string') {
      const label = entry.trim();
      if (!label) continue;
      const id = slugifyOptionId(label);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        label,
        swatchHex: COLOUR_SWATCHES[label.toLowerCase()],
      });
    } else if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const rawLabel = rec['label'] ?? rec['name'] ?? rec['value'] ?? rec['id'];
      if (typeof rawLabel !== 'string' || !rawLabel.trim()) continue;
      const label = rawLabel.trim();
      const id =
        typeof rec['id'] === 'string' && rec['id'].trim()
          ? rec['id'].trim()
          : slugifyOptionId(label);
      if (seen.has(id)) continue;
      seen.add(id);
      const swatch =
        typeof rec['swatchHex'] === 'string'
          ? rec['swatchHex']
          : typeof rec['color'] === 'string'
            ? rec['color']
            : typeof rec['hex'] === 'string'
              ? rec['hex']
              : COLOUR_SWATCHES[label.toLowerCase()];
      out.push({id, label, swatchHex: swatch});
    }
  }

  return out;
}

export function extractVariationGroupFromProduct(
  product: CustomerProductRow,
): ItemVariationGroup | undefined {
  const rawColours = product.colours ?? product.colors;
  const colourOptions = normalizeOptionList(rawColours);
  if (colourOptions.length > 0) {
    return {
      id: 'colour',
      label: 'Colour',
      options: colourOptions,
      source: 'catalogue',
    };
  }

  const rawSizes = product.sizes;
  const sizeOptions = normalizeOptionList(rawSizes);
  if (sizeOptions.length > 0) {
    return {
      id: 'size',
      label: 'Size',
      options: sizeOptions,
      source: 'catalogue',
    };
  }

  const candidates: {groupId: string; label: string; value: unknown}[] = [
    {groupId: 'variation', label: 'Variation', value: product.variations},
    {groupId: 'variation', label: 'Variant', value: product.variants},
    {groupId: 'option', label: 'Option', value: product.options},
  ];
  for (const cand of candidates) {
    const opts = normalizeOptionList(cand.value);
    if (opts.length > 0) {
      return {
        id: cand.groupId,
        label: cand.label,
        options: opts,
        source: 'catalogue',
      };
    }
  }

  if (product.attributes && typeof product.attributes === 'object') {
    for (const [key, val] of Object.entries(product.attributes)) {
      const opts = normalizeOptionList(val);
      if (opts.length > 0) {
        const pretty = key.replace(/[_-]+/g, ' ').trim();
        const label = pretty ? pretty[0].toUpperCase() + pretty.slice(1) : 'Variation';
        return {
          id: slugifyOptionId(key),
          label,
          options: opts,
          source: 'catalogue',
        };
      }
    }
  }

  return undefined;
}

export function resolveProductVariationGroup(
  product: CustomerProductRow,
): ItemVariationGroup | undefined {
  const fromCatalogue = extractVariationGroupFromProduct(product);
  if (fromCatalogue) {
    return fromCatalogue;
  }

  const descriptor = `${product.slug ?? ''} ${product.name ?? ''}`.trim();
  if (!descriptor) return undefined;

  for (const rule of ITEM_VARIATION_RULES) {
    if (rule.match(descriptor)) {
      return {
        ...rule.group,
        options: rule.group.options.map((opt) => ({...opt})),
      };
    }
  }

  return undefined;
}

export function sanitizeItemQuantity(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }
  return Math.min(MAX_ITEM_QUANTITY, Math.floor(num));
}

export function computeSelectedItemQuantity(
  item: Pick<SelectedOrderItem, 'quantity' | 'variationQuantities'>,
  variationGroup?: ItemVariationGroup,
): number {
  const variationEntries = Object.values(item.variationQuantities ?? {});
  const hasVariationSupport = Boolean(variationGroup?.options?.length) || variationEntries.length > 0;
  if (hasVariationSupport) {
    return variationEntries.reduce((sum, qty) => sum + sanitizeItemQuantity(qty), 0);
  }
  return sanitizeItemQuantity(item.quantity);
}

export interface VariationBreakdownEntry {
  optionId: string;
  label: string;
  quantity: number;
  swatchHex?: string;
}

export function getVariationBreakdown(
  item: Pick<SelectedOrderItem, 'variationQuantities'>,
  variationGroup?: ItemVariationGroup,
): VariationBreakdownEntry[] {
  const quantities = item.variationQuantities ?? {};
  const result: VariationBreakdownEntry[] = [];
  const consumed = new Set<string>();

  if (variationGroup) {
    for (const opt of variationGroup.options) {
      const qty = sanitizeItemQuantity(quantities[opt.id]);
      if (qty > 0) {
        result.push({
          optionId: opt.id,
          label: opt.label,
          quantity: qty,
          swatchHex: opt.swatchHex,
        });
      }
      consumed.add(opt.id);
    }
  }

  for (const [optId, rawQty] of Object.entries(quantities)) {
    if (consumed.has(optId)) continue;
    const qty = sanitizeItemQuantity(rawQty);
    if (qty > 0) {
      result.push({
        optionId: optId,
        label: optId.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        quantity: qty,
      });
    }
  }

  return result;
}

export function formatServiceOperationLabel(op: ServiceOperation): string {
  switch (op) {
    case 'wash':
      return 'Wash only';
    case 'iron':
      return 'Iron / Press';
    case 'wash_and_iron':
      return 'Wash & Iron';
    case 'dry_clean':
      return 'Dry Clean';
    case 'starch_and_press':
      return 'Starch & Press';
    case 'stain_treatment':
      return 'Stain Treatment';
    case 'standard':
    default:
      return 'Standard';
  }
}

export function buildOrderItemNotes(
  item: SelectedOrderItem,
  variationGroup?: ItemVariationGroup,
): string | undefined {
  const parts: string[] = [];
  const breakdown = getVariationBreakdown(item, variationGroup);
  if (breakdown.length > 0) {
    const groupLabel = variationGroup?.label ?? 'Variations';
    const summary = breakdown.map((b) => `${b.label} × ${b.quantity}`).join(', ');
    parts.push(`${groupLabel}: ${summary}`);
  }
  const customNote = item.notes?.trim();
  if (customNote) {
    parts.push(customNote);
  }
  return parts.length > 0 ? parts.join(' | ') : undefined;
}

export interface OrderSummaryLineItem {
  item: SelectedOrderItem;
  quantity: number;
  variations: VariationBreakdownEntry[];
  operationLabel?: string;
  estimatedLineTotal: number | null;
}

export interface CategorySelectionSummary {
  lines: OrderSummaryLineItem[];
  distinctItemCount: number;
  totalItemCount: number;
  estimatedSubtotal: number | null;
  hasCompletePricing: boolean;
}

export function computeCategorySelectionSummary(
  items: SelectedOrderItem[],
  servicesById: ReadonlyMap<string, ServiceItem>,
): CategorySelectionSummary {
  const lines: OrderSummaryLineItem[] = [];
  let totalItemCount = 0;
  let estimatedSubtotal = 0;
  let pricedLineCount = 0;

  for (const item of items) {
    const service = servicesById.get(item.serviceId);
    const qty = computeSelectedItemQuantity(item, service?.variationGroup);
    if (qty <= 0) continue;

    const unitPrice =
      typeof item.estimatedUnitPrice === 'number' && item.estimatedUnitPrice > 0
        ? item.estimatedUnitPrice
        : typeof service?.startingPrice === 'number' && service.startingPrice > 0
          ? service.startingPrice
          : undefined;

    const estimatedLineTotal = unitPrice !== undefined ? unitPrice * qty : null;
    if (estimatedLineTotal !== null) {
      estimatedSubtotal += estimatedLineTotal;
      pricedLineCount += 1;
    }

    totalItemCount += qty;
    lines.push({
      item: {...item, quantity: qty},
      quantity: qty,
      variations: getVariationBreakdown(item, service?.variationGroup),
      operationLabel: item.serviceOperation
        ? formatServiceOperationLabel(item.serviceOperation)
        : undefined,
      estimatedLineTotal,
    });
  }

  return {
    lines,
    distinctItemCount: lines.length,
    totalItemCount,
    estimatedSubtotal: pricedLineCount > 0 ? estimatedSubtotal : null,
    hasCompletePricing: lines.length > 0 && pricedLineCount === lines.length,
  };
}

export function buildOrderPayloadItems(
  items: SelectedOrderItem[],
  servicesById: ReadonlyMap<string, ServiceItem>,
): OrderItemInputDto[] {
  const merged = new Map<string, OrderItemInputDto>();

  for (const item of items) {
    const service = servicesById.get(item.serviceId);
    const quantity = computeSelectedItemQuantity(item, service?.variationGroup);
    if (quantity <= 0 || !item.productId) continue;

    const key = `${item.productId}::${item.serviceOperation ?? ''}`;
    const note = buildOrderItemNotes(item, service?.variationGroup);
    const existing = merged.get(key);

    if (existing) {
      existing.quantity = Math.min(MAX_ITEM_QUANTITY, existing.quantity + quantity);
      if (note) {
        existing.notes = existing.notes ? `${existing.notes}; ${note}` : note;
      }
    } else {
      const dto: OrderItemInputDto = {
        productId: item.productId,
        quantity,
      };
      if (item.serviceOperation) {
        dto.serviceOperation = item.serviceOperation;
      }
      if (note) {
        dto.notes = note;
      }
      merged.set(key, dto);
    }
  }

  return Array.from(merged.values());
}

export function isLaundryOrDryCleaningText(text: string): boolean {
  const normalized = text.toLowerCase();
  return (
    normalized.includes('laundry') ||
    normalized.includes('dry-cleaning') ||
    normalized.includes('dry_cleaning') ||
    normalized.includes('dry clean') ||
    normalized.includes('garment')
  );
}

export function isItemizedServiceCategory(
  category?: ServiceCategory,
  categoryServices: ServiceItem[] = [],
): boolean {
  if (category) {
    const descriptor = `${category.id} ${category.slug ?? ''} ${category.name}`;
    if (isLaundryOrDryCleaningText(descriptor)) {
      return true;
    }
  }
  return categoryServices.some((svc) => Boolean(svc.variationGroup));
}
