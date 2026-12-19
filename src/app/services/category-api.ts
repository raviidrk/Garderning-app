import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class CategoryApi {
  
}

import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

import {
  ApiSuccessResponse,
  Category,
  CategoryRequest,
  CategoryQuery,
  Subcategory,
  SubcategoryQuery,
  SubcategoryRequest
} from '../models/category.model';

export interface CategoryApi {
  getAll(query?: CategoryQuery): Observable<Category[]>;

  getById(id: string, includeInactive?: boolean): Observable<Category>;

  create(data: CategoryRequest): Observable<ApiSuccessResponse>;

  update(
    id: string,
    data: CategoryRequest
  ): Observable<ApiSuccessResponse>;

  delete(id: string): Observable<void>;

  getSubcategories(query?: SubcategoryQuery): Observable<Subcategory[]>;

  createSubcategory(data: SubcategoryRequest): Observable<ApiSuccessResponse>;

  updateSubcategory(
    id: string,
    data: SubcategoryRequest
  ): Observable<ApiSuccessResponse>;

  deleteSubcategory(id: string): Observable<void>;
}

export const CATEGORY_API =
  new InjectionToken<CategoryApi>('CATEGORY_API');
