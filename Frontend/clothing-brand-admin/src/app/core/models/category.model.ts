/**
 * Which kind of products a category holds. Drives the fields the admin product
 * form shows and how the storefront prices/renders variants:
 *  - 'simple'  → plain base price + stock, no variants
 *  - 'weight'  → price per kg → auto pack prices (250g/500g/1kg)
 *  - 'apparel' → colors + sizes (S/M/L) + size chart
 */
export type CategoryVariantType = 'simple' | 'weight' | 'apparel';

/** How a category's products are priced. */
export type PricingMode = 'fixed' | 'per_measure';

/** How a variant dimension is entered in the admin form. */
export type DimensionInputType = 'measure' | 'list' | 'swatch';

/** Data type of a custom attribute. */
export type AttributeDataType = 'text' | 'number' | 'bool' | 'select';

/** A variant dimension a category's products vary along (Weight, Size, Color…). */
export interface CategoryOptionType {
  name: string;
  inputType: DimensionInputType;
  presets: string[];
  affectsPrice: boolean;
}

/** A typed metadata attribute a category's products carry (Origin, Brand…). */
export interface CategoryAttributeDef {
  name: string;
  dataType: AttributeDataType;
  options: string[];
  filterable: boolean;
  showOnStorefront: boolean;
}

/** Parse the raw JSON config strings the API returns into typed arrays. */
export function parseOptionTypes(json?: string): CategoryOptionType[] {
  try { return json ? JSON.parse(json) : []; } catch { return []; }
}
export function parseAttributeDefs(json?: string): CategoryAttributeDef[] {
  try { return json ? JSON.parse(json) : []; } catch { return []; }
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  variantType?: CategoryVariantType;
  pricingMode?: PricingMode;
  unitLabel?: string;
  optionTypes?: string;   // raw JSON — parse with parseOptionTypes()
  attributes?: string;    // raw JSON — parse with parseAttributeDefs()
  isActive: boolean;
  displayOrder: number;
  productCount?: number;
  createdAt: Date;
  updatedAt?: Date;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  variantType?: CategoryVariantType;
  pricingMode?: PricingMode;
  unitLabel?: string;
  optionTypes?: string;
  attributes?: string;
  isActive: boolean;
  displayOrder: number;
  productCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CategorySaveDto {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  variantType?: CategoryVariantType;
  pricingMode?: PricingMode;
  unitLabel?: string;
  optionTypes?: string;   // raw JSON string
  attributes?: string;    // raw JSON string
  isActive?: boolean;
  displayOrder?: number;
}

export interface CategoryListResponse {
  success: boolean;
  data: CategoryDto[];
  count: number;
  message?: string;
}

export interface CategoryResponse {
  success: boolean;
  data: CategoryDto;
  message?: string;
}
