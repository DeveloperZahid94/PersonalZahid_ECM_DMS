import { ProductDto } from '../../core/models';

/** One way to buy a product: a pack size, or the product itself when it has no sizes. */
export interface Pack {
  /** Size name sent to the bag; undefined when the product has no sizes. */
  name?: string;
  price: number;
  /** Price before the discount, for this same pack. */
  was?: number;
  percentOff?: number;
  /** Price per kg (or litre…) when the category is sold by measure. */
  unitRate?: number;
  unitLabel?: string;
  stock: number;
}

const GRAMS = /^(g|gm|gms|gram|grams)$/;

/** Reads "250g", "1.5 kg", "500 ml" as a quantity of `unit`. 0 when it is not a measure. */
export function measureOf(label: string, unit = 'kg'): number {
  const m = /([\d.]+)\s*(kgs?|gms?|grams?|g|ltr|lit(?:re|er)s?|ml|l)?\b/i.exec(label.trim());
  const value = m ? parseFloat(m[1]) : NaN;
  if (!m || isNaN(value)) return 0;
  const from = (m[2] ?? '').toLowerCase();
  switch (unit.toLowerCase()) {
    case 'kg': return GRAMS.test(from) ? value / 1000 : value;
    case 'g': return from.startsWith('k') ? value * 1000 : value;
    case 'l': case 'litre': return from === 'ml' ? value / 1000 : value;
    case 'ml': return from === 'l' || from.startsWith('l') ? value * 1000 : value;
    default: return value;
  }
}

/**
 * The packs of a product. When a category is sold by measure, the "was" price is for a
 * whole unit (a kilo), so each pack is compared by its own rate per kilo: a 250g pack is
 * never set against the price of a kilo.
 */
export function packsOf(p: ProductDto): Pack[] {
  const before = p.compareAtPrice ?? 0;
  const build = (price: number, stock: number, name?: string): Pack => {
    const pack: Pack = { name, price, stock };
    const qty = name && p.categoryPricingMode === 'per_measure' ? measureOf(name, p.categoryUnitLabel) : 0;
    if (qty > 0) {
      pack.unitRate = Math.round((price / qty) * 100) / 100;
      pack.unitLabel = p.categoryUnitLabel || 'kg';
    }
    const was = Math.round(qty > 0 ? before * qty : p.price > 0 ? (before * price) / p.price : 0);
    if (was > price) {
      pack.was = was;
      pack.percentOff = Math.round((1 - price / was) * 100);
    }
    return pack;
  };
  if (!p.sizes?.length) return [build(p.price, p.stockQuantity ?? 0)];
  return p.sizes.map((s) => build((s.price ?? 0) > 0 ? s.price : p.price, s.stock ?? 0, s.name));
}

/** The pack to show first: the smallest one that can be bought. */
export function firstPack(packs: Pack[]): Pack {
  return packs.find((x) => x.stock > 0) ?? packs[0];
}
