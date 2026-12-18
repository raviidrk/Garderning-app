import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

export type ProductApiStatus = 'Active' | 'Draft' | 'Archived';

export interface ProductApiCategoryDto {
  category_id: string;
  name: string;
}

export interface ProductApiSubCategoryDto {
  sub_category_id?: string | null;
  id?: string | null;
  name?: string | null;
}

export interface ProductApiVariantDto {
  variant_id: string;
  variant_name: string;
  selling_price: number;
  retail_price: number;
}

export interface ProductApiImageDto {
  image_id: string;
  image_data?: string | null;
  image_content_type?: string | null;
}

export interface ProductApiDto {
  product_id: string;
  name: string;
  description?: string | null;
  category?: ProductApiCategoryDto | null;
  sub_category?: ProductApiSubCategoryDto | null;
  status: string;
  variant_count: number;
  default_variant?: ProductApiVariantDto | null;
  primary_image?: ProductApiImageDto | null;
  created_at?: string | null;
  modified_at?: string | null;
}

export interface ProductApiCollectionResponse {
  data?: ProductApiDto[];
}

export interface ProductApiItem {
  id: string;
  name: string;
  description?: string;
  categoryId?: string;
  category: string;
  subCategoryId?: string;
  subCategory: string;
  status: ProductApiStatus;
  variantCount: number;
  defaultVariant?: {
    id: string;
    name: string;
    sellingPrice: number;
    retailPrice: number;
  };
  imageUrl?: string;
  createdAt: string;
  modifiedAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProductApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://192.168.1.6:8000/api/v1.0';
  private readonly baseUrl = `${this.apiUrl}/products`;

  getAll(includeArchived = false): Observable<ProductApiItem[]> {
    const params = new HttpParams().set('include_archived', String(includeArchived));

    return this.http
      .get<ProductApiDto[] | ProductApiCollectionResponse>(this.baseUrl, { params })
      .pipe(
        map(response => this.extractProducts(response).map(dto => this.mapProduct(dto))),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  private extractProducts(
    response: ProductApiDto[] | ProductApiCollectionResponse
  ): ProductApiDto[] {
    if (Array.isArray(response)) {
      return response;
    }

    return Array.isArray(response?.data) ? response.data : [];
  }

  private mapProduct(dto: ProductApiDto): ProductApiItem {
    return {
      id: dto.product_id,
      name: dto.name,
      description: dto.description ?? undefined,
      categoryId: dto.category?.category_id ?? undefined,
      category: dto.category?.name ?? '',
      subCategoryId: dto.sub_category?.sub_category_id ?? dto.sub_category?.id ?? undefined,
      subCategory: dto.sub_category?.name ?? '',
      status: this.normalizeStatus(dto.status),
      variantCount: dto.variant_count ?? 0,
      defaultVariant: dto.default_variant
        ? {
            id: dto.default_variant.variant_id,
            name: dto.default_variant.variant_name,
            sellingPrice: dto.default_variant.selling_price,
            retailPrice: dto.default_variant.retail_price
          }
        : undefined,
      imageUrl: this.resolveImageUrl(
        dto.primary_image?.image_data,
        dto.primary_image?.image_content_type
      ),
      createdAt: dto.created_at ?? '',
      modifiedAt: dto.modified_at ?? undefined
    };
  }

  private normalizeStatus(status?: string | null): ProductApiStatus {
    const normalized = status?.trim().toLowerCase();
    if (normalized === 'draft') {
      return 'Draft';
    }
    if (normalized === 'archived') {
      return 'Archived';
    }
    return 'Active';
  }

  private resolveImageUrl(
    rawImage?: string | null,
    contentType?: string | null
  ): string | undefined {
    const value = rawImage?.trim();
    if (!value) {
      return undefined;
    }

    if (value.startsWith('http://') || value.startsWith('https://')) {
      return value;
    }

    const dataUrlMatch = /^data:([^;]+);base64,(.*)$/s.exec(value);
    if (dataUrlMatch) {
      const b64 = this.unwrapDoubleEncodedBase64(dataUrlMatch[2].trim());
      if (!b64) {
        return undefined;
      }
      const mime =
        this.normalizeMimeType(contentType) ||
        this.normalizeMimeType(dataUrlMatch[1]) ||
        'image/webp';
      return `data:${mime};base64,${b64}`;
    }

    const normalizedBase64 = this.unwrapDoubleEncodedBase64(value);
    const detectedMime = this.detectImageMime(normalizedBase64);
    const mime = this.normalizeMimeType(contentType) || detectedMime || 'image/webp';

    return `data:${mime};base64,${normalizedBase64}`;
  }

  private unwrapDoubleEncodedBase64(value: string): string {
    if (this.detectImageMime(value)) {
      return value;
    }

    try {
      const decoded = atob(value);
      const dataUrlMatch = /^data:([^;]+);base64,(.*)$/s.exec(decoded);
      if (dataUrlMatch) {
        return dataUrlMatch[2].trim();
      }
      if (this.detectImageMime(decoded)) {
        return decoded;
      }
    } catch {
      // Not double-encoded; return as-is.
    }

    return value;
  }

  private normalizeMimeType(contentType?: string | null): string | null {
    const value = contentType?.trim().toLowerCase();
    if (!value) {
      return null;
    }
    return value === 'image/jpg' ? 'image/jpeg' : value;
  }

  private detectImageMime(base64: string): string | null {
    if (base64.startsWith('/9j/')) return 'image/jpeg';
    if (base64.startsWith('iVBOR')) return 'image/png';
    if (base64.startsWith('R0lGOD')) return 'image/gif';
    if (base64.startsWith('UklGR')) return 'image/webp';
    if (base64.startsWith('PHN2Z')) return 'image/svg+xml';
    return null;
  }

  private formatHttpError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error;
      if (typeof body === 'string' && body.trim()) {
        return body;
      }
      if (body && typeof body === 'object') {
        const detail = (body as { detail?: unknown; message?: unknown }).detail;
        if (typeof detail === 'string' && detail.trim()) {
          return detail;
        }
        if (Array.isArray(detail) && detail.length > 0) {
          const messages = detail
            .map(item =>
              item && typeof item === 'object' && 'msg' in item
                ? String((item as { msg: unknown }).msg)
                : JSON.stringify(item)
            )
            .filter(Boolean);
          if (messages.length > 0) {
            return messages.join('; ');
          }
        }
        const message = (body as { message?: unknown }).message;
        if (typeof message === 'string' && message.trim()) {
          return message;
        }
      }
      return error.message || `Request failed with status ${error.status}`;
    }

    return error instanceof Error ? error.message : 'An unexpected error occurred';
  }
}
