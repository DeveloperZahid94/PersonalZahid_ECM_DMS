import { ProductDto, ProductSaveDto, CategoryAttributeDef } from '../../../core/models';
import { measureOf } from '../../../shared/shop/pack';

export interface DraftPack {
  id: number;
  name: string;
  /** Typed by hand. Ignored while the price follows the rate. */
  price: number | null;
  stock: number | null;
  /** False while the price follows the rate per kg (or litre…). */
  ownPrice: boolean;
  /** What one pack costs the shop. Saved apart from the product; never shown in the shop. */
  cost: number | null;
}
export interface DraftColor { id: number; name: string; colorCode: string }
export interface DraftPhoto { url: string; alt: string }

/** Everything the form holds. Numbers are null while their box is empty. */
export interface ProductDraft {
  name: string;
  sku: string;
  slug: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  photos: DraftPhoto[];
  rate: number | null;
  packs: DraftPack[];
  price: number | null;
  stock: number | null;
  compareAtPrice: number | null;
  colors: DraftColor[];
  sizeChartId: string | null;
  attributes: Record<string, unknown>;
  lowStockThreshold: number | null;
  isTaxable: boolean;
  taxClassId: string | null;
  hsnCode: string;
  isActive: boolean;
  isFeatured: boolean;
  /** What the product costs the shop, when it has no packs. */
  cost: number | null;
  /** Typed to fill every pack's cost by its weight; not saved itself. */
  costRate: number | null;
}

export const EMPTY_DRAFT: ProductDraft = {
  name: '', sku: '', slug: '', categoryId: '', shortDescription: '', description: '', photos: [],
  rate: null, packs: [], price: null, stock: null, compareAtPrice: null, colors: [], sizeChartId: null, attributes: {},
  lowStockThreshold: 10, isTaxable: true, taxClassId: null, hsnCode: '', isActive: true, isFeatured: false,
  cost: null, costRate: null,
};

let lastId = 0;
export const nextId = (): number => ++lastId;
export const newPack = (name = ''): DraftPack => ({ id: nextId(), name, price: null, stock: null, ownPrice: false, cost: null });

const cents = (n: number): number => Math.round(n * 100) / 100;
export const slugOf = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** What the rate makes this pack cost, or null when there is no rate or the size is not a measure. */
export function ratePrice(pack: DraftPack, rate: number | null, unit: string | null): number | null {
  if (!unit || !rate) return null;
  const qty = measureOf(pack.name, unit);
  return qty > 0 ? cents(rate * qty) : null;
}

/** The price this pack is sold at. */
export function packPrice(pack: DraftPack, rate: number | null, unit: string | null): number | null {
  return pack.ownPrice ? pack.price : (ratePrice(pack, rate, unit) ?? pack.price);
}

/**
 * Only pack prices are saved, not the rate. This finds the rate that explains most of them,
 * so packs priced by hand stay as they are instead of being recalculated.
 */
export function rateFrom(packs: DraftPack[], unit: string): number | null {
  const measured = packs
    .map((p) => ({ p, qty: measureOf(p.name, unit) }))
    .filter((x) => x.qty > 0 && (x.p.price ?? 0) > 0)
    // The largest pack gives the most exact rate: its rounding error is the smallest.
    .sort((a, b) => b.qty - a.qty);
  let best: number | null = null;
  let most = 0;
  for (const { p, qty } of measured) {
    const rate = cents(p.price! / qty);
    const fits = measured.filter((x) => Math.abs(rate * x.qty - x.p.price!) < 0.011).length;
    if (fits > most) [best, most] = [rate, fits];
  }
  return best;
}

/** Smallest first when every size can be measured; otherwise the order they were added in. */
export function inOrder(packs: DraftPack[], unit: string | null): DraftPack[] {
  if (!unit || packs.some((p) => !measureOf(p.name, unit))) return packs;
  return [...packs].sort((a, b) => measureOf(a.name, unit) - measureOf(b.name, unit));
}

export function draftOf(p: ProductDto, unit: string | null): ProductDraft {
  let packs: DraftPack[] = p.sizes.map((s) => ({ id: nextId(), name: s.name, price: s.price || null, stock: s.stock ?? 0, ownPrice: true, cost: null }));
  const rate = unit ? rateFrom(packs, unit) : null;
  packs = packs.map((k) => {
    const byRate = ratePrice(k, rate, unit);
    return { ...k, ownPrice: byRate === null || Math.abs(byRate - (k.price ?? 0)) >= 0.011 };
  });
  let attributes: Record<string, unknown> = {};
  try { attributes = p.attributeValues ? JSON.parse(p.attributeValues) : {}; } catch { /* Unreadable values start empty. */ }
  return {
    name: p.name, sku: p.sku, slug: p.slug, categoryId: p.categoryId,
    shortDescription: p.shortDescription ?? '', description: p.description ?? '',
    photos: p.images.map((i) => ({ url: i.imageUrl, alt: i.altText ?? '' })),
    rate, packs, price: p.price, stock: p.stockQuantity, compareAtPrice: p.compareAtPrice || null,
    colors: p.colors.map((c) => ({ id: nextId(), name: c.name, colorCode: c.colorCode })),
    sizeChartId: p.sizeChartId ?? null, attributes,
    lowStockThreshold: p.lowStockThreshold, isTaxable: p.isTaxable ?? true, taxClassId: p.taxClassId ?? null, hsnCode: p.hsnCode ?? '',
    isActive: p.isActive, isFeatured: p.isFeatured,
    cost: null, costRate: null,
  };
}

/** The same body the products API has always received. */
export function saveDto(
  d: ProductDraft,
  o: { unit: string | null; packsPriced: boolean; hasSizeChart: boolean; attributes: CategoryAttributeDef[]; slug: string; isEdit: boolean },
): ProductSaveDto {
  const name = d.name.trim();
  const sizes = inOrder(d.packs, o.unit).map((p, i) => ({
    name: p.name.trim(), displayOrder: i, stock: p.stock ?? 0, price: o.packsPriced ? (packPrice(p, d.rate, o.unit) ?? 0) : 0,
  }));
  const colors = d.colors.map((c, i) => ({ name: c.name.trim(), colorCode: c.colorCode, displayOrder: i }));
  return {
    name, sku: d.sku.trim(), slug: o.slug, categoryId: d.categoryId,
    description: d.description.trim() || undefined,
    shortDescription: d.shortDescription.trim() || undefined,
    // Listing cards show "from": the cheapest pack.
    price: sizes.length && o.packsPriced ? Math.min(...sizes.map((s) => s.price)) : (d.price ?? 0),
    compareAtPrice: d.compareAtPrice || undefined,
    stock: sizes.length ? sizes.reduce((sum, s) => sum + s.stock, 0) : (d.stock ?? 0),
    lowStockThreshold: d.lowStockThreshold ?? 10,
    taxClassId: d.taxClassId, hsnCode: d.hsnCode.trim() || undefined, isTaxable: d.isTaxable,
    sizeChartId: o.hasSizeChart ? d.sizeChartId : null,
    attributeValues: JSON.stringify(Object.fromEntries(o.attributes.map((a) => [a.name, d.attributes[a.name] ?? (a.dataType === 'bool' ? false : '')]))),
    isFeatured: d.isFeatured, isActive: d.isActive,
    // The shop shows the first photo first, so the first one is the main one.
    images: d.photos.map((p, i) => ({ imageUrl: p.url, altText: p.alt.trim() || name, displayOrder: i, isPrimary: i === 0 })),
    // When editing, an empty list removes what was saved; leaving it out would keep it.
    colors: colors.length || o.isEdit ? colors : undefined,
    sizes: sizes.length || o.isEdit ? sizes : undefined,
  };
}

/** The cost prices to save for the product: its own, or one per named pack. */
export function costsOf(d: ProductDraft): { cost: number | null; packs: { pack: string; cost: number | null }[] } {
  const packs = d.packs.filter((p) => p.name.trim()).map((p) => ({ pack: p.name.trim(), cost: p.cost ?? null }));
  return { cost: packs.length ? null : (d.cost ?? null), packs };
}
