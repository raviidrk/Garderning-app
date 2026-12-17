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

  it('should fetch categories from GET API and map image_content_type, image_data, and subcategories', () => {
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
      expect(categories[0].updatedAt).toBe('2026-12-12T20:35:54+05:30');
      expect(categories[0].subcategories).toEqual([
        {
          id: 'SUB000001',
          categoryId: 'CAT000001',
          name: 'Leafy Greens',
          description: 'Fresh leafy vegetables',
          isActive: true,
          createdBy: 'USR000001',
          modifiedBy: 'USR000001',
          createdAt: '2026-12-16T18:08:49.171Z',
          updatedAt: '2026-12-16T18:08:49.171Z'
        }
      ]);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true&offset=0&limit=100'
    );
    expect(req.request.method).toBe('GET');

    req.flush([
      {
        id: 'CAT000001',
        name: 'Vegetables',
        description: 'Vegetable',
        image_data: '/9j/4AAQ',
        image_content_type: 'image/jpg',
        is_active: true,
        created_by: 'USR000001',
        modified_by: 'USR000001',
        created_at: '2026-12-12T20:35:54+05:30',
        updated_at: '2026-12-12T20:35:54+05:30',
        subcategories: [
          {
            id: 'SUB000001',
            category_id: 'CAT000001',
            name: 'Leafy Greens',
            description: 'Fresh leafy vegetables',
            is_active: true,
            created_by: 'USR000001',
            modified_by: 'USR000001',
            created_at: '2026-12-16T18:08:49.171Z',
            updated_at: '2026-12-16T18:08:49.171Z'
          }
        ]
      }
    ]);
  });

  it('should map string false active flags as inactive', () => {
    service.getAll().subscribe(categories => {
      expect(categories[0].isActive).toBe(false);
      expect(categories[0].subcategories?.[0].isActive).toBe(false);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true&offset=0&limit=100'
    );
    req.flush([
      {
        id: 'CAT000001',
        name: 'Garden Tools',
        is_active: 'false',
        subcategories: [
          {
            id: 'SUB000001',
            category_id: 'CAT000001',
            name: 'Hand Tools',
            is_active: 'false'
          }
        ]
      }
    ]);
  });

  it('should create a category with POST API payload including USR000001 and subcategories', () => {
    service
      .create({
        name: 'Vegetables',
        description: 'Vegetable',
        imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
        isActive: true,
        subcategories: [
          { name: 'Leafy Greens' }
        ]
      })
      .subscribe(created => {
        expect(created.id).toBe('CAT000001');
        expect(created.name).toBe('Vegetables');
        expect(created.imageUrl).toBe('data:image/png;base64,iVBORw0KGgo=');
        expect(created.subcategories?.length).toBe(1);
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(
      expect.objectContaining({
        name: 'Vegetables',
        description: 'Vegetable',
        image_content_type: 'image/png',
        image_data: 'iVBORw0KGgo=',
        is_active: true,
        created_by: 'USR000001',
        modified_by: 'USR000001',
        subcategories: [
          {
            name: 'Leafy Greens',
            description: '',
            is_active: true
          }
        ]
      })
    );
    expect(req.request.body.created_at).toBeTruthy();
    expect(req.request.body.updated_at).toBeTruthy();

    req.flush({
      id: 'CAT000001',
      name: 'Vegetables',
      description: 'Vegetable',
      image_data: 'iVBORw0KGgo=',
      image_content_type: 'image/png',
      is_active: true,
      created_by: 'USR000001',
      modified_by: 'USR000001',
      created_at: '2026-12-15T17:03:07.659Z',
      updated_at: '2026-12-15T17:03:07.659Z',
      subcategories: [
        {
          id: 'SUB000001',
          category_id: 'CAT000001',
          name: 'Leafy Greens',
          description: '',
          is_active: true
        }
      ]
    });
  });

  it('should handle empty image_data gracefully', () => {
    service.getAll().subscribe(categories => {
      expect(categories.length).toBe(1);
      expect(categories[0].imageUrl).toBeUndefined();
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true&offset=0&limit=100'
    );
    req.flush([
      {
        id: 'CAT000001',
        name: 'Vegetables',
        description: 'Vegetable',
        image_data: '',
        image_content_type: 'image/jpg',
        is_active: true,
        created_by: 'USR000001',
        modified_by: 'USR000001',
        created_at: '2026-12-12T20:35:54+05:30',
        updated_at: '2026-12-12T20:35:54+05:30'
      }
    ]);
  });

  it('should pass include_inactive=false when activeOnly is true', () => {
    service.getAll({ activeOnly: true }).subscribe(categories => {
      expect(categories.length).toBe(0);
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=false&offset=0&limit=100'
    );
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('should fetch a single category with GET /category/{category_id}', () => {
    service.getById('CAT000001').subscribe(category => {
      expect(category.id).toBe('CAT000001');
      expect(category.name).toBe('Vegetables');
      expect(category.imageUrl).toBe('data:image/jpeg;base64,/9j/4AAQ');
    });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(req.request.method).toBe('GET');

    req.flush({
      id: 'CAT000001',
      name: 'Vegetables',
      description: 'Vegetable',
      image_data: '/9j/4AAQ',
      image_content_type: 'image/jpg',
      is_active: true,
      created_by: 'USR000001',
      modified_by: 'USR000001',
      created_at: '2026-12-12T20:35:54+05:30',
      updated_at: '2026-12-12T20:35:54+05:30'
    });
  });

  it('should delete a subcategory with the modified_by query parameter', () => {
    service.deleteSubcategory('SUB000001', 'USR000001').subscribe();

    const req = httpMock.expectOne(
      request =>
        request.url === 'http://192.168.1.6:8000/api/v1.0/subcategory/SUB000001' &&
        request.params.get('modified_by') === 'USR000001'
    );
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('should update a category with PATCH /category/{category_id}', () => {
    service
      .update('CAT000001', {
        name: 'Fresh Vegetables',
        description: 'Organic vegetables',
        isActive: false,
        createdAt: '2026-12-12T20:35:54+05:30',
        subcategories: [
          {
            id: 'SUB000001',
            name: 'Leafy Greens',
            description: 'Fresh leafy greens',
            isActive: true
          }
        ]
      })
      .subscribe(updated => {
        expect(updated.id).toBe('CAT000001');
        expect(updated.name).toBe('Fresh Vegetables');
        expect(updated.isActive).toBe(false);
        expect(updated.subcategories?.length).toBe(1);
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(
      expect.objectContaining({
        name: 'Fresh Vegetables',
        description: 'Organic vegetables',
        is_active: false,
        created_at: '2026-12-12T20:35:54+05:30',
        modified_by: 'USR000001',
        subcategories: [
          {
            id: 'SUB000001',
            name: 'Leafy Greens',
            description: 'Fresh leafy greens',
            is_active: true
          }
        ]
      })
    );
    expect(req.request.body.created_by).toBeUndefined();
    expect(req.request.body.updated_at).toBeTruthy();

    req.flush({
      id: 'CAT000001',
      name: 'Fresh Vegetables',
      description: 'Organic vegetables',
      image_data: '',
      image_content_type: '',
      is_active: false,
      created_by: 'USR000001',
      modified_by: 'USR000001',
      created_at: '2026-12-12T20:35:54+05:30',
      updated_at: '2026-12-15T17:45:00Z',
      subcategories: [
        {
          id: 'SUB000001',
          category_id: 'CAT000001',
          name: 'Leafy Greens',
          description: 'Fresh leafy greens',
          is_active: true
        }
      ]
    });
  });

  it('should handle empty response body on PATCH /category/{category_id}', () => {
    service
      .update('CAT000001', {
        name: 'Vegetables',
        description: 'Vegetable',
        isActive: false
      })
      .subscribe(updated => {
        expect(updated.id).toBe('CAT000001');
        expect(updated.isActive).toBe(false);
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(req.request.method).toBe('PATCH');
    req.flush(null, { status: 204, statusText: 'No Content' });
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
    req.flush(null);

    expect(completed).toBe(true);
  });

  it('should unwrap double-encoded image_data on PATCH and send null when image_data is empty', () => {
    // "aVZCT1J3MEtHZ289" is base64("iVBORw0KGgo=")
    service
      .update('CAT000001', {
        name: 'Vegetables',
        description: 'Vegetable',
        imageData: 'aVZCT1J3MEtHZ289',
        imageContentType: 'image/png',
        isActive: true
      })
      .subscribe();

    const patchWithImage = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(patchWithImage.request.method).toBe('PATCH');
    expect(patchWithImage.request.body.image_data).toBe('iVBORw0KGgo=');
    expect(patchWithImage.request.body.image_content_type).toBe('image/png');
    patchWithImage.flush(null, { status: 204, statusText: 'No Content' });

    service
      .update('CAT000001', {
        name: 'Vegetables',
        description: 'Vegetable',
        imageData: '',
        imageContentType: 'image/png',
        isActive: true
      })
      .subscribe();

    const patchWithoutImage = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category/CAT000001'
    );
    expect(patchWithoutImage.request.method).toBe('PATCH');
    expect(patchWithoutImage.request.body.image_data).toBeNull();
    expect(patchWithoutImage.request.body.image_content_type).toBeNull();
    patchWithoutImage.flush(null, { status: 204, statusText: 'No Content' });
  });
});
