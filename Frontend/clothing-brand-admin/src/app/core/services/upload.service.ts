import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';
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
    return from(shrinkImage(file)).pipe(switchMap(picture => {
      const formData = new FormData();
      formData.append('file', picture);
      return this.http.post<UploadResponse>(`${this.baseUrl}/upload/product-image`, formData);
    }));
  }

  /** The upload API answers with a path on the API server; this makes it work from any page. */
  absolute(url: string): string {
    return url.startsWith('/') ? this.baseUrl.replace(/\/api\/?$/, '') + url : url;
  }

  deleteProductImage(filename: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/upload/product-image/${filename}`);
  }
}

/** Longest side of a picture: sharp even as a full-width banner, and a phone photo of 5 MB becomes a few hundred KB. */
const MAX_SIDE = 1920;

/**
 * Makes large photos smaller before they are sent: quicker uploads and pages, and room for many more
 * photos in a small database. Small pictures, GIFs (they may move) and anything the browser cannot
 * read are sent as they are, and so is the original when the smaller one is not smaller after all.
 */
async function shrinkImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    let blob = await toBlob(canvas, 'image/webp');
    if (blob?.type !== 'image/webp') {
      // Safari cannot make WebP: JPEG instead, on white, as JPEG has no see-through parts.
      context.globalCompositeOperation = 'destination-over';
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      blob = await toBlob(canvas, 'image/jpeg');
    }
    if (!blob || blob.size >= file.size) return file;
    const extension = blob.type === 'image/webp' ? '.webp' : '.jpg';
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + extension, { type: blob.type });
  } catch {
    return file;
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, 0.85));
}
