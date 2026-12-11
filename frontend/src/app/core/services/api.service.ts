import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
}

export interface UploadedImageDto {
  imageUrl: string;
  filename: string;
  mimeType: string;
  size: number;
}

function resolveApiBaseUrl(): string {
  const configured = environment.apiBaseUrl;
  if (
    configured.startsWith('/') &&
    typeof window !== 'undefined' &&
    window.location.port === '4200'
  ) {
    return `${window.location.protocol}//${window.location.hostname}:5000${configured}`;
  }
  return configured;
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = resolveApiBaseUrl();
  private readonly assetOrigin = this.baseUrl.replace(/\/api\/v1\/?$/, '');

  resolveImageUrl(url?: string | null, fallback = '/images/sigiriya.jpg'): string {
    if (!url) {
      return fallback;
    }
    if (url.startsWith('/uploads/')) {
      return `${this.assetOrigin}${url}`;
    }
    return url;
  }

  uploadImage(file: File): Observable<ApiResponse<UploadedImageDto>> {
    const formData = new FormData();
    formData.append('image', file);
    return this.http.post<ApiResponse<UploadedImageDto>>(`${this.baseUrl}/uploads/image`, formData);
  }

  get<T>(path: string, params?: Record<string, string | number | boolean>): Observable<ApiResponse<T>> {
    let httpParams = new HttpParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        httpParams = httpParams.set(key, String(value));
      }
    }
    return this.http.get<ApiResponse<T>>(`${this.baseUrl}${path}`, { params: httpParams });
  }

  post<T>(path: string, body: unknown): Observable<ApiResponse<T>> {
    return this.http.post<ApiResponse<T>>(`${this.baseUrl}${path}`, body);
  }

  put<T>(path: string, body: unknown): Observable<ApiResponse<T>> {
    return this.http.put<ApiResponse<T>>(`${this.baseUrl}${path}`, body);
  }

  patch<T>(path: string, body: unknown): Observable<ApiResponse<T>> {
    return this.http.patch<ApiResponse<T>>(`${this.baseUrl}${path}`, body);
  }

  delete<T>(path: string): Observable<ApiResponse<T>> {
    return this.http.delete<ApiResponse<T>>(`${this.baseUrl}${path}`);
  }
}
