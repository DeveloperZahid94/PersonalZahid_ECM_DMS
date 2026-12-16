import { PricingMode } from './category.model';

/**
 * A SuperAdmin-managed "What are you selling?" preset shown on the category form.
 * Bundles display info (title/icon/description) with the category config it applies.
 * optionTypes/attributes are raw JSON strings (parse with the category-model helpers).
 */
export interface ProductTypePreset {
  id: string;
  presetKey: string;
  title: string;
  icon: string;
  description?: string;
  pricingMode: PricingMode;
  unitLabel?: string;
  optionTypes: string;
  attributes: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductTypePresetSave {
  presetKey?: string;
  title: string;
  icon: string;
  description?: string;
  pricingMode: PricingMode;
  unitLabel?: string;
  optionTypes: string;
  attributes: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductTypePresetListResponse {
  success: boolean;
  data: ProductTypePreset[];
  count: number;
}
