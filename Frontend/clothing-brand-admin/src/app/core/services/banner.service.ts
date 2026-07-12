import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  BannerDto,
  BannerSaveDto,
  BannerSettingsDto,
  BannerSettingsSaveDto,
  BannerPageDto
} from '../models';
import { ApiResponse } from '../models';

@Injectable({
  providedIn: 'root'
})
export class BannerService {
  private endpoint = 'banners';

  constructor(private api: ApiService) {}

  // Get all banners (admin)
  getAll(): Observable<ApiResponse<BannerDto[]>> {
    return this.api.get<ApiResponse<BannerDto[]>>(this.endpoint);
  }

  // Get active banners only (public)
  getActive(): Observable<ApiResponse<BannerDto[]>> {
    return this.api.get<ApiResponse<BannerDto[]>>(`${this.endpoint}/active`);
  }

  // Get banner page data (banners + settings)
  getPageData(): Observable<ApiResponse<BannerPageDto>> {
    return this.api.get<ApiResponse<BannerPageDto>>(`${this.endpoint}/page`);
  }

  // Get single banner by ID
  getById(id: string): Observable<ApiResponse<BannerDto>> {
    return this.api.get<ApiResponse<BannerDto>>(`${this.endpoint}/${id}`);
  }

  // Create new banner
  create(banner: BannerSaveDto): Observable<ApiResponse<BannerDto>> {
    return this.api.post<ApiResponse<BannerDto>>(this.endpoint, banner);
  }

  // Update existing banner
  update(id: string, banner: BannerSaveDto): Observable<ApiResponse<BannerDto>> {
    return this.api.put<ApiResponse<BannerDto>>(`${this.endpoint}/${id}`, banner);
  }

  // Delete banner
  delete(id: string): Observable<ApiResponse<any>> {
    return this.api.delete<ApiResponse<any>>(`${this.endpoint}/${id}`);
  }

  // Get banner settings
  getSettings(): Observable<ApiResponse<BannerSettingsDto>> {
    return this.api.get<ApiResponse<BannerSettingsDto>>(`${this.endpoint}/settings`);
  }

  // Update banner settings
  updateSettings(settings: BannerSettingsSaveDto): Observable<ApiResponse<BannerSettingsDto>> {
    return this.api.put<ApiResponse<BannerSettingsDto>>(`${this.endpoint}/settings`, settings);
  }
}
