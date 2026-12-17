import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class CategoryApi {
  
}

import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

import {
  Category,
  CategoryRequest,
  CategoryQuery
} from '../models/category.model';

export interface CategoryApi {
  getAll(query?: CategoryQuery): Observable<Category[]>;

  getById(id: string): Observable<Category>;

  create(data: CategoryRequest): Observable<Category>;

  update(
    id: string,
    data: CategoryRequest
  ): Observable<Category>;

  delete(id: string): Observable<void>;

  deleteSubcategory(id: string, modifiedBy: string): Observable<void>;
}

export const CATEGORY_API =
  new InjectionToken<CategoryApi>('CATEGORY_API');
