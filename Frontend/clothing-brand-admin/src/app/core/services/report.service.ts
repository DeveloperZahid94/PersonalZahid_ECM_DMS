import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import {
  DailySalesReportResponse,
  ProductSalesReportResponse,
  CategorySalesReportResponse,
  CustomerReportResponse,
  TopCustomerReportResponse,
  OrderStatusDistributionResponse,
  MonthlyRevenueReportResponse,
  StockLevelReportResponse,
  PaymentMethodReportResponse
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private endpoint = 'reports';

  constructor(private api: ApiService) {}

  getDailySales(startDate: string, endDate: string): Observable<DailySalesReportResponse> {
    return this.api.get<DailySalesReportResponse>(`${this.endpoint}/sales/daily`, {
      startDate,
      endDate
    });
  }

  getProductSales(): Observable<ProductSalesReportResponse> {
    return this.api.get<ProductSalesReportResponse>(`${this.endpoint}/sales/products`);
  }

  getCategorySales(): Observable<CategorySalesReportResponse> {
    return this.api.get<CategorySalesReportResponse>(`${this.endpoint}/sales/categories`);
  }

  getCustomerReport(): Observable<CustomerReportResponse> {
    return this.api.get<CustomerReportResponse>(`${this.endpoint}/customers`);
  }

  getTopCustomers(top: number = 10): Observable<TopCustomerReportResponse> {
    return this.api.get<TopCustomerReportResponse>(`${this.endpoint}/customers/top`, { top });
  }

  getOrderStatusDistribution(): Observable<OrderStatusDistributionResponse> {
    return this.api.get<OrderStatusDistributionResponse>(`${this.endpoint}/orders/status-distribution`);
  }

  getMonthlyRevenue(year: number): Observable<MonthlyRevenueReportResponse> {
    return this.api.get<MonthlyRevenueReportResponse>(`${this.endpoint}/revenue/monthly`, { year });
  }

  getStockLevels(): Observable<StockLevelReportResponse> {
    return this.api.get<any>(`${this.endpoint}/inventory/stock-levels`).pipe(
      map(response => ({
        ...response,
        data: response.data?.map((item: any) => ({
          ...item,
          stockQuantity: item.currentStock ?? item.stockQuantity ?? 0,
          // Normalize stock status: 'Out of Stock' -> 'OutOfStock', 'Low Stock' -> 'LowStock', 'In Stock' -> 'InStock'
          stockStatus: this.normalizeStockStatus(item.stockStatus)
        })) || []
      }))
    );
  }

  private normalizeStockStatus(status: string): string {
    if (!status) return 'InStock';
    const normalized = status.replace(/\s+/g, '');
    // Map common variations
    if (normalized.toLowerCase() === 'outofstock') return 'OutOfStock';
    if (normalized.toLowerCase() === 'lowstock') return 'LowStock';
    if (normalized.toLowerCase() === 'instock') return 'InStock';
    return status;
  }

  getPaymentMethods(): Observable<PaymentMethodReportResponse> {
    return this.api.get<PaymentMethodReportResponse>(`${this.endpoint}/revenue/payment-methods`);
  }
}
