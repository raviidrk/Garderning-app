import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';

import {
  ApiSuccessResponse,
  Category,
  CategoryApiDto,
  CategoryCreatePayload,
  CategoryQuery,
  CategoryRequest,
  CategorySubcategoryCreatePayload,
  CategorySubcategoryPatchPayload,
  CategoryUpdatePayload,
  Subcategory,
  SubcategoryApiDto,
  SubcategoryCreatePayload,
  SubcategoryQuery,
  SubcategoryRequest,
  SubcategoryUpdatePayload
} from '../models/category.model';
import { API_BASE_URL } from './auth.service';
import { CategoryApi } from './category-api';

interface ListResponse<T> {
  items: T[];
}

@Injectable({
  providedIn: 'root'
})
export class CategoryService implements CategoryApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = API_BASE_URL;
  private readonly baseUrl = `${this.apiUrl}/category`;
  private readonly subcategoryUrl = `${this.apiUrl}/subcategory`;

  getAll(query?: CategoryQuery): Observable<Category[]> {
    const includeInactive = query?.activeOnly ? 'false' : 'true';
    const params = new HttpParams().set('include_inactive', includeInactive);

    return this.http
      .get<ListResponse<CategoryApiDto>>(this.baseUrl, { params })
      .pipe(
        map(response => (response?.items ?? []).map(dto => this.mapCategory(dto))),
        map(categories => this.applyQueryFilter(categories, query)),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  getById(id: string, includeInactive = false): Observable<Category> {
    const params = new HttpParams().set('include_inactive', String(includeInactive));
    return this.http
      .get<CategoryApiDto>(`${this.baseUrl}/${encodeURIComponent(id)}`, { params })
      .pipe(
        map(dto => this.mapCategory(dto)),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  create(data: CategoryRequest): Observable<ApiSuccessResponse> {
    let payload: CategoryCreatePayload;
    try {
      payload = this.toCreatePayload(data);
    } catch (err) {
      return throwError(() => (err instanceof Error ? err : new Error(String(err))));
    }

    return this.http
      .post<ApiSuccessResponse>(this.baseUrl, payload)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  update(id: string, data: CategoryRequest): Observable<ApiSuccessResponse> {
    const payload = this.toUpdatePayload(data);
    return this.http
      .patch<ApiSuccessResponse>(`${this.baseUrl}/${encodeURIComponent(id)}`, payload)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  delete(id: string): Observable<void> {
    return this.http
      .delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  getSubcategories(query?: SubcategoryQuery): Observable<Subcategory[]> {
    const includeInactive = query?.activeOnly ? 'false' : 'true';
    let params = new HttpParams().set('include_inactive', includeInactive);
    if (query?.categoryId?.trim()) {
      params = params.set('category_id', query.categoryId.trim());
    }

    return this.http
      .get<ListResponse<SubcategoryApiDto>>(this.subcategoryUrl, { params })
      .pipe(
        map(response => this.mapSubcategories(response?.items)),
        catchError(err => throwError(() => new Error(this.formatHttpError(err))))
      );
  }

  createSubcategory(data: SubcategoryRequest): Observable<ApiSuccessResponse> {
    const categoryId = data.categoryId?.trim();
    const name = data.name?.trim();
    if (!categoryId || !name) {
      return throwError(() => new Error('Category and subcategory name are required.'));
    }

    const payload: SubcategoryCreatePayload = {
      category_id: categoryId,
      name,
      description: data.description?.trim() || null
    };

    return this.http
      .post<ApiSuccessResponse>(this.subcategoryUrl, payload)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  updateSubcategory(id: string, data: SubcategoryRequest): Observable<ApiSuccessResponse> {
    const payload: SubcategoryUpdatePayload = {};

    if (data.categoryId !== undefined) {
      payload.category_id = data.categoryId.trim() || null;
    }
    if (data.name !== undefined) {
      payload.name = data.name.trim() || null;
    }
    if (data.description !== undefined) {
      payload.description = data.description?.trim() || null;
    }
    if (data.isActive !== undefined) {
      payload.is_active = data.isActive;
    }

    return this.http
      .patch<ApiSuccessResponse>(`${this.subcategoryUrl}/${encodeURIComponent(id)}`, payload)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
  }

  deleteSubcategory(id: string): Observable<void> {
    return this.http
      .delete<void>(`${this.subcategoryUrl}/${encodeURIComponent(id)}`)
      .pipe(catchError(err => throwError(() => new Error(this.formatHttpError(err)))));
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
    const resolved = this.resolveImageParts(dto.image_data, dto.image_content_type);
    return {
      id: dto.category_id,
      name: dto.name,
      description: dto.description ?? undefined,
      imageUrl: resolved.imageUrl,
      imageData: resolved.imageData,
      imageContentType: resolved.imageContentType,
      isActive: Boolean(dto.is_active),
      createdBy: dto.created_by ?? undefined,
      modifiedBy: dto.modified_by ?? undefined,
      createdAt: dto.created_at ?? '',
      updatedAt: dto.modified_at ?? undefined,
      productCount: dto.product_count,
      subCategoryCount: dto.sub_category_count,
      subcategories: dto.sub_categories ? this.mapSubcategories(dto.sub_categories) : undefined
    };
  }

  private mapSubcategories(dtos?: SubcategoryApiDto[] | null): Subcategory[] {
    if (!Array.isArray(dtos)) {
      return [];
    }

    return dtos
      .filter((item): item is SubcategoryApiDto => Boolean(item && item.name?.trim()))
      .map(item => ({
        id: item.subcategory_id ?? undefined,
        categoryId: item.category_id ?? undefined,
        name: item.name,
        description: item.description ?? undefined,
        isActive: Boolean(item.is_active),
        createdBy: item.created_by ?? undefined,
        modifiedBy: item.modified_by ?? undefined,
        createdAt: item.created_at ?? undefined,
        updatedAt: item.modified_at ?? undefined
      }));
  }

  private toCreateSubcategoryPayloads(
    subcategories?: SubcategoryRequest[]
  ): CategorySubcategoryCreatePayload[] {
    if (!Array.isArray(subcategories)) {
      return [];
    }

    return subcategories
      .filter(sub => Boolean(sub.name?.trim()))
      .map(sub => ({
        name: sub.name!.trim(),
        description: sub.description?.trim() || null
      }));
  }

  private toPatchSubcategoryPayloads(
    subcategories?: SubcategoryRequest[]
  ): CategorySubcategoryPatchPayload[] {
    if (!Array.isArray(subcategories)) {
      return [];
    }

    return subcategories
      .filter(sub => Boolean(sub.name?.trim()))
      .map(sub => ({
        ...(sub.id?.trim() ? { subcategory_id: sub.id.trim() } : {}),
        name: sub.name!.trim(),
        description: sub.description?.trim() || null
      }));
  }

  private toCreatePayload(data: CategoryRequest): CategoryCreatePayload {
    const name = data.name?.trim();
    if (!name) {
      throw new Error('Category name is required.');
    }

    const { imageContentType, imageData } = this.extractImagePayload(data);
    if (!imageData || !imageContentType) {
      throw new Error('Category image is required.');
    }

    return {
      image_content_type: imageContentType,
      image_data: imageData,
      name,
      description: data.description?.trim() || null,
      sub_categories: this.toCreateSubcategoryPayloads(data.subcategories)
    };
  }

  private toUpdatePayload(data: CategoryRequest): CategoryUpdatePayload {
    const payload: CategoryUpdatePayload = {};

    if (
      data.imageData !== undefined ||
      data.imageContentType !== undefined ||
      data.imageUrl !== undefined
    ) {
      const { imageContentType, imageData } = this.extractImagePayload(data);
      payload.image_content_type = imageContentType;
      payload.image_data = imageData;
    }

    if (data.name !== undefined) {
      payload.name = data.name.trim() || null;
    }

    if (data.description !== undefined) {
      payload.description = data.description?.trim() || null;
    }

    if (data.isActive !== undefined) {
      payload.is_active = data.isActive;
    }

    if (data.subcategories !== undefined) {
      payload.sub_categories = this.toPatchSubcategoryPayloads(data.subcategories);
    }

    return payload;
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
      const mime =
        this.normalizeMimeType(contentType) ||
        this.normalizeMimeType(dataUrlMatch[1]) ||
        'image/jpeg';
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
