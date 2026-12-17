import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import {
  Category,
  CategoryApiDto,
  CategoryApiPayload,
  CategoryQuery,
  CategoryRequest,
  CategoryUpdatePayload,
  Subcategory,
  SubcategoryApiDto,
  SubcategoryApiPayload,
  SubcategoryRequest
} from '../models/category.model';
import { CategoryApi } from './category-api';

interface CategoryCollectionResponse {
  items?: CategoryApiDto[];
  data?: CategoryApiDto[];
  categories?: CategoryApiDto[];
  results?: CategoryApiDto[];
}

@Injectable({
  providedIn: 'root'
})
export class CategoryService implements CategoryApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://192.168.1.6:8000/api/v1.0';
  private readonly baseUrl = `${this.apiUrl}/category`;
  private readonly defaultUserId = 'USR000001';

  getAll(query?: CategoryQuery): Observable<Category[]> {
    const includeInactive = query?.activeOnly ? 'false' : 'true';
    const params = new HttpParams()
      .set('include_inactive', includeInactive)
      .set('offset', '0')
      .set('limit', '100');

    return this.http
      .get<CategoryApiDto[] | CategoryCollectionResponse>(this.baseUrl, { params })
      .pipe(
        map(response => this.extractCategories(response).map(dto => this.mapCategory(dto))),
        map(categories => this.applyQueryFilter(categories, query)),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  getById(id: string): Observable<Category> {
    return this.http
      .get<CategoryApiDto>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(
        map(dto => this.mapCategory(dto)),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  create(data: CategoryRequest): Observable<Category> {
    return this.http
      .post<CategoryApiDto>(this.baseUrl, this.toApiPayload(data))
      .pipe(
        map(dto => this.mapCategory(dto)),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  update(id: string, data: CategoryRequest): Observable<Category> {
    const payload = this.toUpdatePayload(data);
    return this.http
      .patch<CategoryApiDto | CategoryCollectionResponse | null>(
        `${this.baseUrl}/${encodeURIComponent(id)}`,
        payload
      )
      .pipe(
        map(response => {
          const dto = this.extractSingleCategory(response);
          if (!dto) {
            return {
              id,
              name: payload.name,
              description: payload.description || undefined,
              imageUrl: data.imageUrl || undefined,
              imageData: payload.image_data || undefined,
              imageContentType: payload.image_content_type || undefined,
              isActive: payload.is_active,
              createdBy: data.createdBy,
              modifiedBy: payload.modified_by,
              createdAt: payload.created_at,
              updatedAt: payload.updated_at,
              subcategories: this.mapSubcategoryFallback(id, data.subcategories)
            };
          }
          return this.mapCategory(dto);
        }),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  delete(id: string): Observable<void> {
    return this.http
      .delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  deleteSubcategory(id: string, modifiedBy: string): Observable<void> {
    const params = new HttpParams().set('modified_by', modifiedBy);
    return this.http
      .delete<void>(`${this.apiUrl}/subcategory/${encodeURIComponent(id)}`, { params })
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  private extractSingleCategory(
    response: CategoryApiDto | CategoryCollectionResponse | null
  ): CategoryApiDto | null {
    if (!response) {
      return null;
    }

    if ('id' in response && typeof response.id === 'string') {
      return response;
    }

    const wrapped = (response as CategoryCollectionResponse).data;
    if (wrapped && !Array.isArray(wrapped) && typeof wrapped === 'object' && 'id' in wrapped) {
      return wrapped as CategoryApiDto;
    }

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

  private extractCategories(
    response: CategoryApiDto[] | CategoryCollectionResponse
  ): CategoryApiDto[] {
    if (Array.isArray(response)) {
      return response;
    }

    return response?.items ?? response?.data ?? response?.categories ?? response?.results ?? [];
  }

  private applyQueryFilter(categories: Category[], query?: CategoryQuery): Category[] {
    let result = categories;

    if (query?.search?.trim()) {
      const search = query.search.toLowerCase().trim();
      result = result.filter(item =>
        item.name.toLowerCase().includes(search)
      );
    }

    if (query?.activeOnly) {
      result = result.filter(item => item.isActive);
    }

    return result;
  }

  private mapCategory(dto: CategoryApiDto): Category {
    const resolved = this.resolveImageParts(
      dto.image_data ?? dto.image_url ?? dto.imageUrl,
      dto.image_content_type
    );
    return {
      id: dto.id,
      name: dto.name,
      description: dto.description ?? undefined,
      imageUrl: resolved.imageUrl,
      imageData: resolved.imageData,
      imageContentType: resolved.imageContentType,
      isActive: this.mapIsActive(dto.is_active ?? dto.isActive),
      createdBy: dto.created_by ?? undefined,
      modifiedBy: dto.modified_by ?? undefined,
      createdAt: dto.created_at ?? dto.createdAt ?? '',
      updatedAt: dto.updated_at ?? dto.updatedAt ?? undefined,
      subcategories: this.mapSubcategories(dto.subcategories)
    };
  }

  private mapSubcategories(dtos?: SubcategoryApiDto[] | null): Subcategory[] {
    if (!Array.isArray(dtos)) {
      return [];
    }

    return dtos
      .filter((item): item is SubcategoryApiDto => Boolean(item && item.name?.trim()))
      .map(item => ({
        id: item.id ?? undefined,
        categoryId: item.category_id ?? item.categoryId ?? undefined,
        name: item.name,
        description: item.description ?? undefined,
        isActive: this.mapIsActive(item.is_active ?? item.isActive),
        createdBy: item.created_by ?? undefined,
        modifiedBy: item.modified_by ?? undefined,
        createdAt: item.created_at ?? undefined,
        updatedAt: item.updated_at ?? undefined
      }));
  }

  private mapSubcategoryFallback(
    categoryId: string,
    subcategories?: SubcategoryRequest[]
  ): Subcategory[] {
    if (!Array.isArray(subcategories)) {
      return [];
    }

    return subcategories
      .filter(sub => sub.name?.trim())
      .map(sub => ({
        id: sub.id?.trim() || undefined,
        categoryId,
        name: sub.name.trim(),
        description: sub.description?.trim() || undefined,
        isActive: sub.isActive ?? true
      }));
  }

  private mapIsActive(value: unknown): boolean {
    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'number') {
      return value !== 0;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['false', '0', 'inactive', 'no', ''].includes(normalized)) {
        return false;
      }
      if (['true', '1', 'active', 'yes'].includes(normalized)) {
        return true;
      }
    }

    return true;
  }

  private toSubcategoryPayloads(subcategories?: SubcategoryRequest[]): SubcategoryApiPayload[] {
    if (!Array.isArray(subcategories)) {
      return [];
    }

    return subcategories
      .filter(sub => sub.name?.trim())
      .map(sub => ({
        ...(sub.id?.trim() ? { id: sub.id.trim() } : {}),
        name: sub.name.trim(),
        description: sub.description?.trim() ?? '',
        is_active: sub.isActive ?? true
      }));
  }

  private toApiPayload(data: CategoryRequest): CategoryApiPayload {
    const now = new Date().toISOString();
    const { imageContentType, imageData } = this.extractImagePayload(data);

    return {
      image_content_type: imageContentType,
      image_data: imageData,
      created_at: data.createdAt?.trim() || now,
      updated_at: now,
      name: data.name.trim(),
      description: data.description?.trim() ?? '',
      is_active: data.isActive,
      created_by: data.createdBy?.trim() || this.defaultUserId,
      modified_by: data.modifiedBy?.trim() || this.defaultUserId,
      subcategories: this.toSubcategoryPayloads(data.subcategories)
    };
  }

  private toUpdatePayload(data: CategoryRequest): CategoryUpdatePayload {
    const now = new Date().toISOString();
    const { imageContentType, imageData } = this.extractImagePayload(data);

    return {
      image_content_type: imageContentType,
      image_data: imageData,
      created_at: data.createdAt?.trim() || now,
      updated_at: now,
      name: data.name.trim(),
      description: data.description?.trim() ?? '',
      is_active: data.isActive,
      modified_by: data.modifiedBy?.trim() || this.defaultUserId,
      subcategories: this.toSubcategoryPayloads(data.subcategories)
    };
  }

  private extractImagePayload(data: CategoryRequest): {
    imageContentType: string | null;
    imageData: string | null;
  } {
    const rawData = data.imageData?.trim();
    if (rawData) {
      const normalized = this.unwrapDoubleEncodedBase64(rawData);
      const detectedMime = this.detectImageMime(normalized);
      return {
        imageContentType: data.imageContentType?.trim() || detectedMime || 'image/jpeg',
        imageData: normalized
      };
    }

    const rawUrl = data.imageUrl?.trim() ?? '';
    if (!rawUrl) {
      return {
        imageContentType: null,
        imageData: null
      };
    }

    const dataUrlMatch = /^data:([^;]+);base64,(.*)$/s.exec(rawUrl);
    if (dataUrlMatch) {
      const normalized = this.unwrapDoubleEncodedBase64(dataUrlMatch[2].trim());
      if (!normalized) {
        return { imageContentType: null, imageData: null };
      }
      return {
        imageContentType: dataUrlMatch[1],
        imageData: normalized
      };
    }

    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return {
        imageContentType: null,
        imageData: null
      };
    }

    const normalized = this.unwrapDoubleEncodedBase64(rawUrl);
    const detectedMime = this.detectImageMime(normalized);
    return {
      imageContentType: data.imageContentType?.trim() || detectedMime || 'image/jpeg',
      imageData: normalized
    };
  }

  private resolveImageParts(
    rawImage?: string | null,
    contentType?: string | null
  ): {
    imageUrl?: string;
    imageData?: string;
    imageContentType?: string;
  } {
    const value = rawImage?.trim();
    if (!value) {
      return {};
    }

    if (value.startsWith('http://') || value.startsWith('https://')) {
      return { imageUrl: value };
    }

    const dataUrlMatch = /^data:([^;]+);base64,(.*)$/s.exec(value);
    if (dataUrlMatch) {
      const b64 = this.unwrapDoubleEncodedBase64(dataUrlMatch[2].trim());
      const mime = this.normalizeMimeType(contentType) || this.normalizeMimeType(dataUrlMatch[1]) || 'image/jpeg';
      return {
        imageUrl: `data:${mime};base64,${b64}`,
        imageData: b64,
        imageContentType: contentType?.trim() || dataUrlMatch[1]
      };
    }

    const normalizedBase64 = this.unwrapDoubleEncodedBase64(value);
    const detectedMime = this.detectImageMime(normalizedBase64);
    const mime = this.normalizeMimeType(contentType) || detectedMime || 'image/jpeg';

    return {
      imageUrl: `data:${mime};base64,${normalizedBase64}`,
      imageData: normalizedBase64,
      imageContentType: contentType?.trim() || detectedMime || mime
    };
  }

  private unwrapDoubleEncodedBase64(value: string): string {
    if (this.detectImageMime(value)) {
      return value;
    }

    // Some endpoints return a base64-encoded base64 image string (e.g. "aVZCT1J..." -> "iVBOR...").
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
}
