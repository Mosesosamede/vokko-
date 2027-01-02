import {
  CustomerProductRow,
  CustomerProductVariationRow,
  OrderItemInputDto,
  ServiceOperation,
} from './customer-api.models';
import {
  ItemVariationGroup,
  ItemVariationOption,
  SelectedOrderItem,
  ServiceCategory,
  ServiceItem,
  ServiceSubcategory,
} from './models';

export const MAX_ITEM_QUANTITY = 999;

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
      if (rec['is_active'] === false || rec['isActive'] === false) continue;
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
          : typeof rec['swatch_hex'] === 'string'
            ? rec['swatch_hex']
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

export function buildVariationGroupFromRows(
  rows: CustomerProductVariationRow[],
): ItemVariationGroup | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  const activeRows = rows.filter((r) => r && r.is_active !== false && r.isActive !== false);
  const options = normalizeOptionList(activeRows);
  if (options.length === 0) return undefined;

  const first = activeRows[0];
  const rawLabel =
    first.group_label ?? first.groupLabel ?? first.group ?? first.variation_type ?? first.type;
  const prettyLabel =
    typeof rawLabel === 'string' && rawLabel.trim()
      ? rawLabel
          .trim()
          .replace(/[_-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Variation';
  const groupId =
    typeof first.group_id === 'string' && first.group_id.trim()
      ? first.group_id.trim()
      : slugifyOptionId(prettyLabel);

  return {
    id: groupId,
    label: prettyLabel,
    options,
    source: 'catalogue',
  };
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

// Strict backend-only resolution: never invent product variations when absent from backend data.
export function resolveProductVariationGroup(
  product: CustomerProductRow,
): ItemVariationGroup | undefined {
  return extractVariationGroupFromProduct(product);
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
  if (item.serviceGroupLabel?.trim()) {
    parts.push(`Service: ${item.serviceGroupLabel.trim()}`);
  }
  if (item.genderGroup) {
    const groupTitle =
      item.genderGroup === 'men' ? 'Men' : item.genderGroup === 'women' ? 'Women' : 'Shared';
    parts.push(`Section: ${groupTitle}`);
  }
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
  subcategoryName?: string;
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
      subcategoryName: item.subcategoryName ?? service?.subcategoryName,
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

export function resolveSingleOrderSubcategoryId(
  items: SelectedOrderItem[],
  servicesById: ReadonlyMap<string, ServiceItem>,
): string | undefined {
  const subIds = new Set<string>();
  for (const item of items) {
    const service = servicesById.get(item.serviceId);
    const qty = computeSelectedItemQuantity(item, service?.variationGroup);
    if (qty <= 0) continue;
    const subId = item.subcategoryId ?? service?.backendSubcategoryId ?? service?.subcategoryId;
    if (subId) {
      subIds.add(subId);
    }
  }
  return subIds.size === 1 ? Array.from(subIds)[0] : undefined;
}

export function matchesCatalogueSearchQuery(item: ServiceItem, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    item.name,
    item.slug ?? '',
    item.shortDescription,
    item.subcategoryName ?? '',
    ...(item.keywords ?? []),
  ]
    .join(' ')
    .toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((tok) => hay.includes(tok));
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
  categorySubcategories: ServiceSubcategory[] = [],
): boolean {
  if (category) {
    const descriptor = `${category.id} ${category.slug ?? ''} ${category.name}`;
    if (isLaundryOrDryCleaningText(descriptor)) {
      return true;
    }
  }
  if (categorySubcategories.length > 0) {
    return true;
  }
  return categoryServices.some((svc) => Boolean(svc.variationGroup));
}
