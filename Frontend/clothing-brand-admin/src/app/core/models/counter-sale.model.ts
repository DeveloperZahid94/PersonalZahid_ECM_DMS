/** Counter sales: billing customers who visit the store. Amounts are rupees. */

export type CounterPayMethod = 'Cash' | 'UPI' | 'Card' | 'Bank' | 'PayLater';

export interface CounterSaleStatus {
  /** This admin may bill at the counter (Super Admin → Menu Access → Counter Sale). */
  allowed: boolean;
}

export interface CounterPack {
  name: string;
  price: number;
  stock: number;
}

export interface CounterProduct {
  id: string;
  name: string;
  sku: string;
  category: string | null;
  imageUrl: string | null;
  price: number;
  stock: number;
  taxRate: number;
  packs: CounterPack[];
}

export interface CounterSaleItem {
  productId: string;
  size: string | null;
  quantity: number;
}

export interface CounterSale {
  items: CounterSaleItem[];
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  discountAmount?: number;
  discountPercent?: number | null;
  paymentMethod?: CounterPayMethod;
  paymentReference?: string | null;
  amountReceived?: number | null;
  notes?: string | null;
  key?: string;
}

export interface CounterQuoteLine {
  productId: string;
  name: string;
  size: string | null;
  quantity: number;
  unitPrice: number;
  taxableAmount: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
  available: number;
  problem: string | null;
}

export interface CounterQuote {
  lines: CounterQuoteLine[];
  subTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  discount: number;
  total: number;
  problems: string[];
}

export interface CounterSaleResult {
  orderId: string;
  orderNumber: string;
  total: number;
  duplicate: boolean;
}

export interface BillItem {
  id: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  size: string | null;
  taxableAmount: number;
  taxRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  taxAmount: number;
  hsnCode: string | null;
}

/** Everything a printed bill needs, for any order. */
export interface OrderBill {
  orderId: string;
  orderNumber: string;
  source: 'Online' | 'Store';
  orderDate: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  subTotal: number;
  shippingCost: number;
  tax: number;
  cgst: number;
  sgst: number;
  igst: number;
  discount: number;
  total: number;
  amountReceived: number | null;
  soldBy: string | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  address: string | null;
  /** The delivery address in parts, for the courier label. */
  shipName?: string | null;
  shipPhone?: string | null;
  shipLine1?: string | null;
  shipLine2?: string | null;
  shipCity?: string | null;
  shipState?: string | null;
  shipPostalCode?: string | null;
  notes: string | null;
  seller: {
    name: string; logoUrl: string | null; address: string | null; phone: string | null; email: string | null;
    gstin: string | null; state: string | null; registrationNumber: string | null;
  };
  items: BillItem[];
}
