import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import { API_BASE_URL } from './auth.service';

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

export type ProductApiStatusPayload = 'ACTIVE' | 'DRAFT' | 'ARCHIVED';

export interface ProductVariantCreatePayload {
  sku?: string | null;
  variant_name: string;
  description?: string | null;
  selling_price: number;
  retail_price?: number | null;
  attributes: Record<string, string>;
  is_default: boolean;
}

export interface ProductCreatePayload {
  category_id: string;
  sub_category_id?: string | null;
  name: string;
  description?: string | null;
  status: ProductApiStatusPayload;
  variants: ProductVariantCreatePayload[];
}

export interface ProductUpdatePayload {
  category_id?: string | null;
  sub_category_id?: string | null;
  name?: string | null;
  description?: string | null;
  status?: ProductApiStatusPayload | null;
}

export interface ProductSuccessResponse {
  status: 'Success';
  msg: string;
}

export interface ProductDetailImageDto {
  file_name: string | null;
  alt_text: string | null;
  display_order: number;
  is_primary: boolean;
  image_content_type: string;
  image_id: string;
  image_data: string;
}

export interface ProductDetailVariantDto {
  sku: string | null;
  variant_name: string;
  description: string | null;
  selling_price: number;
  retail_price: number | null;
  attributes: Record<string, unknown>;
  variant_id: string;
  is_default: boolean;
  is_active: boolean;
  images: ProductDetailImageDto[];
}

export interface ProductDetailDto {
  created_at: string;
  modified_at: string;
  product_id: string;
  name: string;
  description: string | null;
  category: ProductApiCategoryDto;
  sub_category: ProductApiSubCategoryDto | null;
  status: string;
  variants: ProductDetailVariantDto[];
}

export interface ProductDetailImage {
  imageId: string;
  fileName: string;
  altText: string | null;
  displayOrder: number;
  isPrimary: boolean;
  imageContentType: string;
  previewUrl: string;
}

export interface ProductDetailVariant {
  variantId: string;
  sku: string;
  variantName: string;
  description: string;
  sellingPrice: number;
  retailPrice: number | null;
  attributes: Record<string, string>;
  isDefault: boolean;
  isActive: boolean;
  images: ProductDetailImage[];
}

export interface ProductDetail {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
  status: ProductApiStatus;
  variants: ProductDetailVariant[];
  createdAt: string;
  modifiedAt: string;
}

export interface ProductVariantUpdateItemPayload {
  variant_id: string;
  sku?: string | null;
  variant_name?: string | null;
  description?: string | null;
  selling_price?: number | null;
  retail_price?: number | null;
  attributes?: Record<string, string> | null;
  is_default?: boolean | null;
  is_active?: boolean | null;
}

export interface ProductVariantBatchCreateResponse {
  status: 'success';
  message: string;
  variants: { variant_id: string }[];
}

export interface ProductCreateVariantResult {
  variant_id: string;
  variant_name: string;
  is_default: boolean;
}

export interface ProductCreateResponse {
  status: 'success';
  message: string;
  data: {
    product_id: string;
    name: string;
    status: string;
    variants: ProductCreateVariantResult[];
  };
}

export interface VariantImageUploadItem {
  file: File;
  fileName: string;
  altText?: string | null;
  displayOrder: number;
  isPrimary: boolean;
}

export interface ProductImageUploadResponse {
  file_name: string | null;
  alt_text: string | null;
  display_order: number;
  is_primary: boolean;
  image_content_type: string;
  image_id: string;
  variant_id: string;
}

export interface ProductImageBatchItemResult {
  index: number;
  file_name: string | null;
  status: 'success' | 'failed';
  image?: ProductImageUploadResponse | null;
  error?: string | null;
  error_status_code?: number | null;
}

export interface ProductImageBatchResponse {
  results: ProductImageBatchItemResult[];
  succeeded: number;
  failed: number;
}

@Injectable({
  providedIn: 'root'
})
export class ProductApiService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = API_BASE_URL;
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

  getById(productId: string, includeNonActive = false): Observable<ProductDetail> {
    const url = `${this.baseUrl}/${encodeURIComponent(productId)}`;
    const params = new HttpParams().set('include_nonactive', String(includeNonActive));
    return this.http.get<ProductDetailDto>(url, { params }).pipe(
      map(dto => this.mapProductDetail(dto)),
      catchError(err => throwError(() => new Error(this.formatHttpError(err))))
    );
  }

  create(payload: ProductCreatePayload): Observable<ProductCreateResponse> {
    return this.http
      .post<ProductCreateResponse>(this.baseUrl, payload)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  update(productId: string, payload: ProductUpdatePayload): Observable<ProductSuccessResponse> {
    const url = `${this.baseUrl}/${encodeURIComponent(productId)}`;
    return this.http
      .patch<ProductSuccessResponse>(url, payload)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  addVariants(
    productId: string,
    variants: ProductVariantCreatePayload[]
  ): Observable<ProductVariantBatchCreateResponse> {
    const url = `${this.baseUrl}/${encodeURIComponent(productId)}/variants`;
    return this.http
      .post<ProductVariantBatchCreateResponse>(url, { variants })
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  updateVariants(
    productId: string,
    variants: ProductVariantUpdateItemPayload[]
  ): Observable<ProductSuccessResponse> {
    const url = `${this.baseUrl}/${encodeURIComponent(productId)}/variants`;
    return this.http
      .patch<ProductSuccessResponse>(url, { variants })
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  deleteVariant(productId: string, variantId: string): Observable<ProductSuccessResponse> {
    const url = `${this.baseUrl}/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}`;
    return this.http
      .delete<ProductSuccessResponse>(url)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  deleteVariantImage(
    productId: string,
    variantId: string,
    imageId: string
  ): Observable<ProductSuccessResponse> {
    const url = `${this.baseUrl}/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/images/${encodeURIComponent(imageId)}`;
    return this.http
      .delete<ProductSuccessResponse>(url)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  uploadVariantImages(
    productId: string,
    variantId: string,
    images: VariantImageUploadItem[]
  ): Observable<ProductImageBatchResponse> {
    const formData = new FormData();
    const metadata = {
      images: images.map(item => ({
        file_name: item.fileName,
        alt_text: item.altText ?? null,
        display_order: item.displayOrder,
        is_primary: item.isPrimary
      }))
    };

    for (const item of images) {
      formData.append('image_files', item.file, item.fileName);
    }
    formData.append('image_metadata', JSON.stringify(metadata));

    const url = `${this.baseUrl}/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/images`;
    return this.http
      .post<ProductImageBatchResponse>(url, formData)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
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

  private mapProductDetail(dto: ProductDetailDto): ProductDetail {
    return {
      id: dto.product_id,
      name: dto.name,
      description: dto.description ?? '',
      categoryId: dto.category?.category_id ?? '',
      categoryName: dto.category?.name ?? '',
      subCategoryId: dto.sub_category?.sub_category_id ?? dto.sub_category?.id ?? '',
      subCategoryName: dto.sub_category?.name ?? '',
      status: this.normalizeStatus(dto.status),
      variants: (dto.variants ?? [])
        .filter(variant => variant.is_active !== false)
        .map(variant => ({
          variantId: variant.variant_id,
          sku: variant.sku ?? '',
          variantName: variant.variant_name,
          description: variant.description ?? '',
          sellingPrice: variant.selling_price,
          retailPrice: variant.retail_price ?? null,
          attributes: this.normalizeAttributes(variant.attributes),
          isDefault: Boolean(variant.is_default),
          isActive: variant.is_active !== false,
          images: (variant.images ?? [])
            .map(img => ({
              imageId: img.image_id,
              fileName: img.file_name ?? `image-${img.image_id}`,
              altText: img.alt_text ?? null,
              displayOrder: img.display_order,
              isPrimary: Boolean(img.is_primary),
              imageContentType: img.image_content_type,
              previewUrl: this.resolveImageUrl(img.image_data, img.image_content_type) ?? ''
            }))
            .sort((a, b) => a.displayOrder - b.displayOrder)
        })),
      createdAt: dto.created_at ?? '',
      modifiedAt: dto.modified_at ?? ''
    };
  }

  private normalizeAttributes(raw?: Record<string, unknown> | null): Record<string, string> {
    const result: Record<string, string> = {};
    if (!raw || typeof raw !== 'object') {
      return result;
    }
    for (const [key, value] of Object.entries(raw)) {
      if (value !== null && value !== undefined) {
        result[key] = String(value);
      }
    }
    return result;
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
