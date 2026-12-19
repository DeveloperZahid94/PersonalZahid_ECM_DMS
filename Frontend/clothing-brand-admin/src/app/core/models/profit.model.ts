/** Cost prices and profit. Rupees, before GST. */

export type ProfitBasis = 'cost' | 'purchases';

export interface ProductCostRow {
  productId: string;
  product: string;
  sku: string;
  category: string | null;
  /** kg, litre… when the category is sold by measure. */
  unit: string | null;
  isActive: boolean;
  /** '' for a product sold without packs. */
  pack: string;
  price: number;
  cost: number | null;
  updatedAt: string | null;
}

export interface ProductCostSave {
  productId: string;
  pack: string;
  cost: number | null;
}

export interface ProductCosts {
  cost: number | null;
  packs: { pack: string; cost: number | null }[];
}

export interface ProfitLine {
  id: string | null;
  name: string;
  amount: number;
  isStockPurchase: boolean;
}

export interface ProfitMonth {
  month: string;
  netSales: number;
  stockCost: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  orders: number;
}

export interface ProfitLoss {
  from: string;
  to: string;
  basis: ProfitBasis;
  orders: number;
  itemSales: number;
  deliveryCharges: number;
  discounts: number;
  returns: number;
  netSales: number;
  costOfSales: number;
  stockBought: number;
  stockCost: number;
  grossProfit: number;
  expenses: ProfitLine[];
  runningExpenses: number;
  deliveryPay: number;
  totalExpenses: number;
  netProfit: number;
  gstCollected: number;
  unitsWithoutCost: number;
  salesWithoutCost: number;
  fillableLines: number;
  categories: ProfitLine[];
  trend: ProfitMonth[];
}

export interface ProductProfit {
  productId: string;
  product: string;
  pack: string | null;
  category: string | null;
  units: number;
  unitsReturned: number;
  sales: number;
  cost: number;
  unitsWithoutCost: number;
  profit: number;
}

export interface ProductProfitReport {
  from: string;
  to: string;
  rows: ProductProfit[];
}

export interface OrderProfit {
  orderId: string;
  orderNumber: string;
  day: string;
  source: 'Online' | 'Store';
  customer: string | null;
  status: string;
  itemSales: number;
  delivery: number;
  discount: number;
  returns: number;
  netSales: number;
  cost: number;
  unitsWithoutCost: number;
  profit: number;
}

export interface OrderProfitPage {
  from: string;
  to: string;
  total: number;
  items: OrderProfit[];
  netSales: number;
  cost: number;
  profit: number;
  lossMaking: number;
}

export interface OrderProfitLine {
  product: string;
  pack: string | null;
  quantity: number;
  sales: number;
  unitCost: number | null;
  profit: number | null;
}

export interface OrderProfitDetail extends OrderProfit {
  /** Whether the order counts as a sale yet (paid or delivered, not cancelled). */
  counted: boolean;
  lines: OrderProfitLine[];
}
