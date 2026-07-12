// Types matching backend DTOs in ClothingBrand.API/DTO/PromoCodeDto.cs.

export type PromoCodeDiscountType = 'percent' | 'amount';

export interface PromoCode {
  id: string;
  code: string;
  productId: string;
  discountType: PromoCodeDiscountType;
  discountValue: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromoCodeSave {
  code: string;
  productId: string;
  discountType: PromoCodeDiscountType;
  discountValue: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
}

export interface PromoCodeCartItem {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface ApplyPromoCodeRequest {
  code: string;
  items: PromoCodeCartItem[];
}

export interface ApplyPromoCodeResponse {
  valid: boolean;
  message: string;
  code?: string;
  productId?: string;
  productName?: string;
  discountType?: PromoCodeDiscountType;
  discountValue?: number;
  discountAmount: number;
}
