import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import {
  ProductDto,
  ProductSaveDto,
  ProductListResponse,
  ProductResponse,
  LowStockProduct
} from '../models';
import { ApiResponse } from '../models/api-response.model';

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private endpoint = 'products';

  constructor(private api: ApiService) {}

  // Map backend fields to frontend format and ensure arrays are initialized
  private mapProduct(product: any): ProductDto {
    return {
      ...product,
      stockQuantity: product.stock ?? product.stockQuantity ?? 0,
      colors: Array.isArray(product.colors) ? product.colors : [],
      sizes: Array.isArray(product.sizes) ? product.sizes : [],
      images: Array.isArray(product.images) ? product.images : []
    };
  }

  getAll(): Observable<ProductListResponse> {
    return this.api.get<ProductListResponse>(this.endpoint).pipe(
      map(response => ({
        ...response,
        data: {
          ...response.data,
          products: response.data.products.map(p => this.mapProduct(p))
        }
      }))
    );
  }

  getById(id: string): Observable<ProductResponse> {
    return this.api.get<ProductResponse>(`${this.endpoint}/${id}`).pipe(
      map(response => ({
        ...response,
        data: this.mapProduct(response.data)
      }))
    );
  }

  getBySlug(slug: string): Observable<ProductResponse> {
    return this.api.get<ProductResponse>(`${this.endpoint}/slug/${slug}`).pipe(
      map(response => ({
        ...response,
        data: this.mapProduct(response.data)
      }))
    );
  }

  getByCategory(categoryId: string): Observable<ProductListResponse> {
    return this.api.get<ProductListResponse>(`${this.endpoint}/category/${categoryId}`).pipe(
      map(response => ({
        ...response,
        data: {
          ...response.data,
          products: response.data.products.map(p => this.mapProduct(p))
        }
      }))
    );
  }

  getFeatured(): Observable<ProductListResponse> {
    // Backend returns { success, data: [...products], count } - data is array directly
    return this.api.get<any>(`${this.endpoint}/featured`).pipe(
      map(response => {
        // Handle the case where data is an array directly (backend format)
        const products = Array.isArray(response.data)
          ? response.data
          : response.data?.products || [];
        return {
          success: response.success,
          data: {
            products: products.map((p: any) => this.mapProduct(p)),
            totalCount: response.count || products.length
          },
          message: response.message
        };
      })
    );
  }

  getLowStock(): Observable<ApiResponse<LowStockProduct[]>> {
    return this.api.get<ApiResponse<any[]>>(`${this.endpoint}/low-stock`).pipe(
      map(response => ({
        ...response,
        data: response.data?.map((p: any) => ({
          ...p,
          stockQuantity: p.stock ?? p.stockQuantity ?? 0
        })) || []
      }))
    );
  }

  create(product: ProductSaveDto): Observable<ApiResponse<any>> {
    return this.api.post<ApiResponse<any>>(this.endpoint, product).pipe(
      map(response => ({
        ...response,
        data: response.data
      }))
    );
  }

  update(id: string, product: ProductSaveDto): Observable<ApiResponse<any>> {
    return this.api.put<ApiResponse<any>>(`${this.endpoint}/${id}`, product).pipe(
      map(response => ({
        ...response,
        data: response.data ? this.mapProduct(response.data) : null
      }))
    );
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`${this.endpoint}/${id}`);
  }
}
