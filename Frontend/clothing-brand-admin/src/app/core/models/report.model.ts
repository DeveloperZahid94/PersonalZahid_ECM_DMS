// Dashboard Stats
export interface DashboardStats {
  totalRevenue: number;
  todayRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  lowStockProducts: number;
  totalCustomers: number;
  newCustomersToday: number;
  topSellingProducts?: TopSellingProduct[];
  recentOrders?: RecentOrder[];
  // Calculated fields (may not come from backend)
  revenueGrowth?: number;
  orderGrowth?: number;
}

export interface TopSellingProduct {
  productId: string;
  productName: string;
  totalSold: number;
  revenue: number;
}

export interface RecentOrder {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  status: string;
  orderDate: string;
}

export interface DashboardStatsResponse {
  success: boolean;
  data: DashboardStats;
  message?: string;
}

// Daily Sales Report
export interface DailySalesReport {
  date: string;
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
}

export interface DailySalesReportResponse {
  success: boolean;
  data: DailySalesReport[];
  message?: string;
}

// Product Sales Report
export interface ProductSalesReport {
  productId: string;
  productName: string;
  sku: string;
  categoryName: string;
  totalQuantitySold: number;
  totalRevenue: number;
  averagePrice: number;
}

export interface ProductSalesReportResponse {
  success: boolean;
  data: ProductSalesReport[];
  message?: string;
}

// Category Sales Report
export interface CategorySalesReport {
  categoryId: string;
  categoryName: string;
  totalProducts: number;
  totalQuantitySold: number;
  totalRevenue: number;
  percentageOfTotal: number;
}

export interface CategorySalesReportResponse {
  success: boolean;
  data: CategorySalesReport[];
  message?: string;
}

// Customer Report
export interface CustomerReport {
  userId: string;
  customerName: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lastOrderDate: string;
  registrationDate: string;
}

export interface CustomerReportResponse {
  success: boolean;
  data: CustomerReport[];
  message?: string;
}

// Top Customers Report
export interface TopCustomerReport {
  userId: string;
  customerName: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
  rank: number;
}

export interface TopCustomerReportResponse {
  success: boolean;
  data: TopCustomerReport[];
  message?: string;
}

// Order Status Distribution
export interface OrderStatusDistribution {
  orderStatus?: string;  // Backend returns 'orderStatus'
  status?: string;       // Alias for compatibility (mock data uses this)
  count: number;
  percentage: number;
}

export interface OrderStatusDistributionResponse {
  success: boolean;
  data: OrderStatusDistribution[];
  message?: string;
}

// Monthly Revenue Report
export interface MonthlyRevenueReport {
  month: number;
  year: number;
  monthName: string;
  orderCount?: number;       // Backend returns 'orderCount'
  revenue?: number;          // Backend returns 'revenue'
  totalRevenue?: number;     // Alias for compatibility (mock data uses this)
  totalOrders?: number;      // Alias for compatibility (mock data uses this)
  averageOrderValue: number;
}

export interface MonthlyRevenueReportResponse {
  success: boolean;
  data: MonthlyRevenueReport[];
  message?: string;
}

// Stock Level Report
export interface StockLevelReport {
  productId: string;
  productName: string;
  sku: string;
  categoryName: string;
  stockQuantity: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  stockValue: number;
}

export interface StockLevelReportResponse {
  success: boolean;
  data: StockLevelReport[];
  message?: string;
}

export enum StockStatus {
  InStock = 'InStock',
  LowStock = 'LowStock',
  OutOfStock = 'OutOfStock'
}

// Payment Methods Report
export interface PaymentMethodReport {
  paymentMethod: string;
  totalOrders: number;
  totalRevenue: number;
  percentage: number;
}

export interface PaymentMethodReportResponse {
  success: boolean;
  data: PaymentMethodReport[];
  message?: string;
}
