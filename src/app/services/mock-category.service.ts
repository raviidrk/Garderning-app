import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

import {
  BehaviorSubject,
  Observable,
  of,
  throwError
} from 'rxjs';

import { delay, map } from 'rxjs/operators';

import {
  Category,
  CategoryRequest,
  CategoryQuery
} from '../models/category.model';

import { CategoryApi } from './category-api';

@Injectable({
  providedIn: 'root'
})
export class MockCategoryService implements CategoryApi {

  private readonly storageKey = 'gardening_categories';

  private readonly platformId = inject(PLATFORM_ID);

  private categoriesSubject = new BehaviorSubject<Category[]>(
    this.loadCategories()
  );

  private categories$ = this.categoriesSubject.asObservable();

  // GET ALL
  getAll(query?: CategoryQuery): Observable<Category[]> {

    return this.categories$.pipe(

      map(categories => {

        let result = [...categories];

        if (query?.search?.trim()) {

          const search = query.search.toLowerCase().trim();

          result = result.filter(item =>
            item.name.toLowerCase().includes(search) ||
            item.tamilName?.toLowerCase().includes(search)
          );
        }

        if (query?.activeOnly) {
          result = result.filter(item => item.isActive);
        }

        return result;
      }),

      delay(200)
    );
  }

  // GET BY ID
  getById(id: string): Observable<Category> {

    const category = this.categoriesSubject.value.find(
      x => x.id === id
    );

    if (!category) {
      return throwError(() => new Error('Category not found'));
    }

    return of({ ...category }).pipe(delay(200));
  }

  // CREATE
  create(data: CategoryRequest): Observable<Category> {

    const name = data.name.trim();

    if (!name) {
      return throwError(
        () => new Error('Category name is required')
      );
    }

    const duplicate = this.categoriesSubject.value.some(
      x => x.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
      return throwError(
        () => new Error('Category already exists')
      );
    }

    const now = new Date().toISOString();

    const category: Category = {
      ...data,
      id: crypto.randomUUID(),
      slug: this.generateSlug(name),
      productCount: 0,
      createdAt: now
    };

    this.save([
      category,
      ...this.categoriesSubject.value
    ]);

    return of({ ...category }).pipe(delay(200));
  }

  // UPDATE
  update(
    id: string,
    data: CategoryRequest
  ): Observable<Category> {

    const categories = this.categoriesSubject.value;

    const index = categories.findIndex(x => x.id === id);

    if (index === -1) {
      return throwError(() => new Error('Category not found'));
    }

    const name = data.name.trim();

    if (!name) {
      return throwError(
        () => new Error('Category name is required')
      );
    }

    const duplicate = categories.some(
      x =>
        x.id !== id &&
        x.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
      return throwError(
        () => new Error('Category already exists')
      );
    }

    const existing = categories[index];

    const updatedCategory: Category = {
      ...existing,
      ...data,
      name,
      slug: this.generateSlug(name),
      productCount: existing.productCount,
      updatedAt: new Date().toISOString()
    };

    const updated = [...categories];

    updated[index] = updatedCategory;

    this.save(updated);

    return of({ ...updatedCategory }).pipe(delay(200));
  }

  // DELETE
  delete(id: string): Observable<void> {

    const category = this.categoriesSubject.value.find(
      x => x.id === id
    );

    if (!category) {
      return throwError(() => new Error('Category not found'));
    }

    if (category.productCount > 0) {
      return throwError(
        () => new Error('Cannot delete a category containing products')
      );
    }

    const updated = this.categoriesSubject.value.filter(
      x => x.id !== id
    );

    this.save(updated);

    return of(void 0).pipe(delay(200));
  }

  // SLUG GENERATION
  private generateSlug(value: string): string {

    return value
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  // SAVE DATA
  private save(categories: Category[]): void {

    this.categoriesSubject.next(categories);

    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(categories)
      );
    }
  }

  // LOAD DATA
  private loadCategories(): Category[] {

    if (isPlatformBrowser(this.platformId)) {

      const stored = localStorage.getItem(this.storageKey);

      if (stored) {
        try {
          return JSON.parse(stored) as Category[];
        } catch {
          console.warn('Invalid category data in localStorage');
        }
      }
    }

    return this.getInitialData();
  }

  // INITIAL DATA
  private getInitialData(): Category[] {

    const now = new Date().toISOString();

    return [
      {
        id: 'CAT001',
        slug: 'plants',
        name: 'Plants',
        tamilName: 'செடிகள்',
        description: 'Indoor and outdoor plants',
        productCount: 25,
        imageUrl: '',
        isActive: true,
        createdAt: now
      },
      {
        id: 'CAT002',
        slug: 'seeds',
        name: 'Seeds',
        tamilName: 'விதைகள்',
        description: 'Vegetable and flower seeds',
        productCount: 15,
        imageUrl: '',
        isActive: true,
        createdAt: now
      },
      {
        id: 'CAT003',
        slug: 'grow-bags',
        name: 'Grow Bags',
        tamilName: 'வளர்ப்பு பைகள்',
        description: 'Gardening grow bags',
        productCount: 12,
        imageUrl: '',
        isActive: true,
        createdAt: now
      },
      {
        id: 'CAT004',
        slug: 'soil',
        name: 'Soil',
        tamilName: 'மண்',
        description: 'Organic soil and compost',
        productCount: 8,
        imageUrl: '',
        isActive: false,
        createdAt: now
      }
    ];
  }
}
