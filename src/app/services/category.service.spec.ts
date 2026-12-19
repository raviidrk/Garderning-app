import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CategoryService } from './category.service';

describe('CategoryService', () => {
  let service: CategoryService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(CategoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should fetch categories from GET /category items response and map category_id and counts', () => {
    service.getAll().subscribe(categories => {
      expect(categories.length).toBe(1);
      expect(categories[0].id).toBe('CAT000001');
      expect(categories[0].name).toBe('Vegetables');
      expect(categories[0].description).toBe('Vegetable');
      expect(categories[0].imageUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
      expect(categories[0].imageContentType).toBe('image/jpg');
      expect(categories[0].isActive).toBe(true);
      expect(categories[0].createdBy).toBe('USR000001');
      expect(categories[0].modifiedBy).toBe('USR000001');
      expect(categories[0].createdAt).toBe('2026-12-12T20:35:54+05:30');
      expect(categories[0].updatedAt).toBe('2026-12-17T19:22:54+05:30');
      expect(categories[0].productCount).toBe(3);
      expect(categories[0].subCategoryCount).toBe(1);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true'
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      items: [
        {
          category_id: 'CAT000001',
          name: 'Vegetables',
          description: 'Vegetable',
          image_data: '/9j/4AAQ',
          image_content_type: 'image/jpg',
          is_active: true,
          created_by: 'USR000001',
          modified_by: 'USR000001',
          created_at: '2026-12-12T20:35:54+05:30',
          modified_at: '2026-12-17T19:22:54+05:30',
          product_count: 3,
          sub_category_count: 1
        }
      ]
    });
  });

  it('should pass include_inactive=false when activeOnly is true', () => {
    service.getAll({ activeOnly: true }).subscribe(categories => {
      expect(categories.length).toBe(0);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=false'
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [] });
  });

  it('should fetch category detail with sub_categories using subcategory_id', () => {
    service.getById('CAT000001', true).subscribe(category => {
      expect(category.id).toBe('CAT000001');
      expect(category.name).toBe('Vegetables');
      expect(category.imageUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
      expect(category.subcategories).toEqual([
        {
          id: 'SUB000001',
          categoryId: 'CAT000001',
          name: 'Brinjal',
          description: 'Brinjal vegetable',
          isActive: true,
          createdBy: 'USR000001',
          modifiedBy: 'USR000001',
          createdAt: '2026-12-12T20:35:54+05:30',
          updatedAt: '2026-12-17T19:22:56+05:30'
        }
      ]);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category/CAT000001?include_inactive=true'
    );
    expect(req.request.method).toBe('GET');

    req.flush({
      category_id: 'CAT000001',
      name: 'Vegetables',
      description: 'Vegetable',
      image_data: '/9j/4AAQ',
      image_content_type: 'image/jpg',
      is_active: true,
      created_by: 'USR000001',
      modified_by: 'USR000001',
      created_at: '2026-12-12T20:35:54+05:30',
      modified_at: '2026-12-17T19:22:54+05:30',
      sub_categories: [
        {
          subcategory_id: 'SUB000001',
          category_id: 'CAT000001',
          name: 'Brinjal',
          description: 'Brinjal vegetable',
          is_active: true,
          created_by: 'USR000001',
          modified_by: 'USR000001',
          created_at: '2026-12-12T20:35:54+05:30',
          modified_at: '2026-12-17T19:22:56+05:30'
        }
      ]
    });
  });

  it('should create a category with the new POST /category payload and return SuccessResponse', () => {
    service
      .create({
        name: 'Vegetables',
        description: 'Vegetable',
        imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
        subcategories: [{ name: 'Leafy Greens', description: 'Fresh greens' }]
      })
      .subscribe(response => {
        expect(response).toEqual({ status: 'Success', msg: 'Category created' });
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'Vegetables',
      description: 'Vegetable',
      image_content_type: 'image/png',
      image_data: 'iVBORw0KGgo=',
      sub_categories: [
        {
          name: 'Leafy Greens',
          description: 'Fresh greens'
        }
      ]
    });

    req.flush({ status: 'Success', msg: 'Category created' }, { status: 201, statusText: 'Created' });
  });

  it('should reject create when image is missing without sending a request', () => {
    let errorMsg = '';
    service.create({ name: 'Vegetables' }).subscribe({
      error: (err: Error) => {
        errorMsg = err.message;
      }
    });

    expect(errorMsg).toBe('Category image is required.');
    httpMock.expectNone('http://192.168.1.6:8000/api/v1.0/category');
  });

  it('should update a category with partial PATCH /category/{category_id}', () => {
    service
      .update('CAT000001', {
        isActive: false
      })
      .subscribe(response => {
        expect(response).toEqual({ status: 'Success', msg: 'Category updated' });
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ is_active: false });
    req.flush({ status: 'Success', msg: 'Category updated' });
  });

  it('should map sub_categories with subcategory_id on full PATCH /category/{category_id}', () => {
    service
      .update('CAT000001', {
        name: 'Fresh Vegetables',
        description: 'Organic vegetables',
        isActive: true,
        subcategories: [
          {
            id: 'SUB000001',
            name: 'Leafy Greens',
            description: 'Fresh leafy greens',
            isActive: true
          }
        ]
      })
      .subscribe();

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      name: 'Fresh Vegetables',
      description: 'Organic vegetables',
      is_active: true,
      sub_categories: [
        {
          subcategory_id: 'SUB000001',
          name: 'Leafy Greens',
          description: 'Fresh leafy greens'
        }
      ]
    });
    req.flush({ status: 'Success', msg: 'Category updated' });
  });

  it('should unwrap double-encoded image_data on PATCH and send null when image_data is empty', () => {
    // "aVZCT1J3MEtHZ289" is base64("iVBORw0KGgo=")
    service
      .update('CAT000001', {
        imageData: 'aVZCT1J3MEtHZ289',
        imageContentType: 'image/png'
      })
      .subscribe();

    const patchWithImage = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(patchWithImage.request.method).toBe('PATCH');
    expect(patchWithImage.request.body.image_data).toBe('iVBORw0KGgo=');
    expect(patchWithImage.request.body.image_content_type).toBe('image/png');
    patchWithImage.flush({ status: 'Success', msg: 'Category updated' });

    service
      .update('CAT000001', {
        imageData: '',
        imageContentType: 'image/png'
      })
      .subscribe();

    const patchWithoutImage = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category/CAT000001'
    );
    expect(patchWithoutImage.request.method).toBe('PATCH');
    expect(patchWithoutImage.request.body.image_data).toBeNull();
    expect(patchWithoutImage.request.body.image_content_type).toBeNull();
    patchWithoutImage.flush({ status: 'Success', msg: 'Category updated' });
  });

  it('should delete a category with DELETE /category/{category_id}', () => {
    let completed = false;
    service.delete('CAT000001').subscribe({
      next: () => {
        completed = true;
      }
    });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(completed).toBe(true);
  });

  it('should fetch subcategories from GET /subcategory using subcategory_id', () => {
    service.getSubcategories({ categoryId: 'CAT000001', activeOnly: false }).subscribe(items => {
      expect(items).toEqual([
        {
          id: 'SUB000001',
          categoryId: 'CAT000001',
          name: 'Brinjal',
          description: 'Brinjal vegetable',
          isActive: true,
          createdBy: 'USR000001',
          modifiedBy: 'USR000001',
          createdAt: '2026-12-12T20:35:54+05:30',
          updatedAt: '2026-12-17T19:22:56+05:30'
        }
      ]);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/subcategory?include_inactive=true&category_id=CAT000001'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      items: [
        {
          subcategory_id: 'SUB000001',
          category_id: 'CAT000001',
          name: 'Brinjal',
          description: 'Brinjal vegetable',
          is_active: true,
          created_by: 'USR000001',
          modified_by: 'USR000001',
          created_at: '2026-12-12T20:35:54+05:30',
          modified_at: '2026-12-17T19:22:56+05:30'
        }
      ]
    });
  });

  it('should create a subcategory with POST /subcategory', () => {
    service
      .createSubcategory({
        categoryId: 'CAT000001',
        name: 'Tomato',
        description: 'Fresh tomatoes'
      })
      .subscribe(response => {
        expect(response).toEqual({ status: 'Success', msg: 'Subcategory created' });
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/subcategory');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      category_id: 'CAT000001',
      name: 'Tomato',
      description: 'Fresh tomatoes'
    });
    req.flush(
      { status: 'Success', msg: 'Subcategory created' },
      { status: 201, statusText: 'Created' }
    );
  });

  it('should update a subcategory with PATCH /subcategory/{subcategory_id}', () => {
    service
      .updateSubcategory('SUB000001', { isActive: true })
      .subscribe(response => {
        expect(response).toEqual({ status: 'Success', msg: 'Subcategory updated' });
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/subcategory/SUB000001');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ is_active: true });
    req.flush({ status: 'Success', msg: 'Subcategory updated' });
  });

  it('should delete a subcategory without modified_by query parameter', () => {
    service.deleteSubcategory('SUB000001').subscribe();

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/subcategory/SUB000001');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.params.keys().length).toBe(0);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('should handle empty image_data gracefully', () => {
    service.getAll().subscribe(categories => {
      expect(categories.length).toBe(1);
      expect(categories[0].imageUrl).toBeUndefined();
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true'
    );
    req.flush({
      items: [
        {
          category_id: 'CAT000001',
          name: 'Vegetables',
          description: 'Vegetable',
          image_data: '',
          image_content_type: 'image/jpg',
          is_active: true,
          created_by: 'USR000001',
          modified_by: 'USR000001',
          created_at: '2026-12-12T20:35:54+05:30',
          modified_at: '2026-12-12T20:35:54+05:30',
          product_count: 0,
          sub_category_count: 0
        }
      ]
    });
  });
});
