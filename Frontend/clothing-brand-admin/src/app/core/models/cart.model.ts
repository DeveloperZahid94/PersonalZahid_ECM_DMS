export interface CartDto {
  id: string;
  userId: string;
  cartItems: CartItemDto[];
  totalAmount: number;
  totalItems: number;
}

export interface CartItemDto {
  id: string;
  productId: string;
  productName: string;
  productImage: string | null;
  productPrice: number;
  quantity: number;
  size: string | null;
  color: string | null;
  subtotal: number;
  stockAvailable: number;
  // Tax info (server-joined from TaxClasses + Products) — drives the GST preview
  // in cart and checkout summaries. The authoritative tax is recomputed server-side
  // at order creation, so this is just a live preview.
  taxRatePercent?: number;
  isTaxable?: boolean;
  hsnCode?: string;
}

export interface AddToCartDto {
  productId: string;
  quantity: number;
  size?: string | null;
  color?: string | null;
}

export interface UpdateCartItemDto {
  quantity: number;
}
