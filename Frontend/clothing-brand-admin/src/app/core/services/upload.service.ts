import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UploadResponse {
  success: boolean;
  data: {
    url: string;
    filename: string;
  };
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UploadService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl || 'http://localhost:5000/api';

  uploadProductImage(file: File): Observable<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<UploadResponse>(`${this.baseUrl}/upload/product-image`, formData);
  }

  /** The upload API answers with a path on the API server; this makes it work from any page. */
  absolute(url: string): string {
    return url.startsWith('/') ? this.baseUrl.replace(/\/api\/?$/, '') + url : url;
  }

  deleteProductImage(filename: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/upload/product-image/${filename}`);
  }
}
