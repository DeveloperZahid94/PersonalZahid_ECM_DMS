import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  TaxClassSaveDto,
  TaxClassListResponse,
  TaxClassResponse
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class TaxClassService {
  private endpoint = 'taxclasses';

  constructor(private api: ApiService) {}

  getAll(includeInactive = false): Observable<TaxClassListResponse> {
    const qs = includeInactive ? '?includeInactive=true' : '';
    return this.api.get<TaxClassListResponse>(`${this.endpoint}${qs}`);
  }

  getById(id: string): Observable<TaxClassResponse> {
    return this.api.get<TaxClassResponse>(`${this.endpoint}/${id}`);
  }

  create(dto: TaxClassSaveDto): Observable<TaxClassResponse> {
    return this.api.post<TaxClassResponse>(this.endpoint, dto);
  }

  update(id: string, dto: TaxClassSaveDto): Observable<TaxClassResponse> {
    return this.api.put<TaxClassResponse>(`${this.endpoint}/${id}`, dto);
  }

  toggleActive(id: string): Observable<any> {
    return this.api.patch(`${this.endpoint}/${id}/toggle-active`, {});
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`${this.endpoint}/${id}`);
  }
}
