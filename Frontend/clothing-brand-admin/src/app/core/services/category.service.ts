import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  CategoryDto,
  CategorySaveDto,
  CategoryListResponse,
  CategoryResponse
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private endpoint = 'categories';

  constructor(private api: ApiService) {}

  getAll(): Observable<CategoryListResponse> {
    return this.api.get<CategoryListResponse>(this.endpoint);
  }

  getById(id: string): Observable<CategoryResponse> {
    return this.api.get<CategoryResponse>(`${this.endpoint}/${id}`);
  }

  getBySlug(slug: string): Observable<CategoryResponse> {
    return this.api.get<CategoryResponse>(`${this.endpoint}/slug/${slug}`);
  }

  create(category: CategorySaveDto): Observable<CategoryResponse> {
    return this.api.post<CategoryResponse>(this.endpoint, category);
  }

  update(id: string, category: CategorySaveDto): Observable<CategoryResponse> {
    return this.api.put<CategoryResponse>(`${this.endpoint}/${id}`, category);
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`${this.endpoint}/${id}`);
  }
}
