import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ProductApiService } from './product-api.service';

describe('ProductApiService', () => {
  let service: ProductApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProductApiService, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(ProductApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call GET /products?include_archived=false and map response items', () => {
    let result: unknown;

    service.getAll(false).subscribe(items => {
      result = items;
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products?include_archived=false'
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      data: [
        {
          product_id: 'PROD000001',
          name: 'Lucky Bamboo',
          description: 'Lucky Bamboo plant',
          category: {
            category_id: 'CAT000002',
            name: 'Water plants'
          },
          sub_category: null,
          status: 'ACTIVE',
          variant_count: 1,
          default_variant: {
            variant_id: 'PRODVAR000001',
            variant_name: 'Standard',
            selling_price: 160,
            retail_price: 200
          },
          primary_image: {
            image_id: 'IMG000001',
            image_data: '',
            image_content_type: 'image/webp'
          },
          created_at: '2026-12-12T20:35:54+05:30',
          modified_at: '2026-12-12T20:35:54+05:30'
        },
        {
          product_id: 'PROD000002',
          name: 'Snake Plant',
          description: 'Air purifying plant',
          category: {
            category_id: 'CAT000001',
            name: 'Indoor plants'
          },
          sub_category: {
            sub_category_id: 'SUB000001',
            name: 'Desk plants'
          },
          status: 'DRAFT',
          variant_count: 3,
          default_variant: null,
          primary_image: {
            image_id: 'IMG000002',
            image_data: 'UklGRh4AAABXRUJQVlA4',
            image_content_type: 'image/webp'
          },
          created_at: '2026-12-12T20:35:54+05:30',
          modified_at: '2026-12-12T20:35:54+05:30'
        }
      ]
    });

    expect(result).toEqual([
      {
        id: 'PROD000001',
        name: 'Lucky Bamboo',
        description: 'Lucky Bamboo plant',
        categoryId: 'CAT000002',
        category: 'Water plants',
        subCategoryId: undefined,
        subCategory: '',
        status: 'Active',
        variantCount: 1,
        defaultVariant: {
          id: 'PRODVAR000001',
          name: 'Standard',
          sellingPrice: 160,
          retailPrice: 200
        },
        imageUrl: undefined,
        createdAt: '2026-12-12T20:35:54+05:30',
        modifiedAt: '2026-12-12T20:35:54+05:30'
      },
      {
        id: 'PROD000002',
        name: 'Snake Plant',
        description: 'Air purifying plant',
        categoryId: 'CAT000001',
        category: 'Indoor plants',
        subCategoryId: 'SUB000001',
        subCategory: 'Desk plants',
        status: 'Draft',
        variantCount: 3,
        defaultVariant: undefined,
        imageUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
        createdAt: '2026-12-12T20:35:54+05:30',
        modifiedAt: '2026-12-12T20:35:54+05:30'
      }
    ]);
  });

  it('should format API error detail messages', () => {
    let errorMessage = '';

    service.getAll(true).subscribe({
      error: (err: Error) => {
        errorMessage = err.message;
      }
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products?include_archived=true'
    );
    req.flush({ detail: 'Unable to load products' }, { status: 500, statusText: 'Server Error' });

    expect(errorMessage).toBe('Unable to load products');
  });
});
