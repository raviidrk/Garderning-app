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

  it('should call POST /products with create payload matching OpenAPI schema', () => {
    let productId: string | undefined;

    service
      .create({
        name: 'Rose Plant',
        description: 'Flowering plant',
        category_id: 'CAT001',
        sub_category_id: 'SUB001',
        status: 'ACTIVE',
        variants: [
          {
            variant_name: 'Small',
            sku: 'RP-SM-001',
            description: 'Small size',
            selling_price: 399,
            retail_price: 499,
            is_default: true,
            attributes: { Size: 'Small', Color: 'Red' }
          }
        ]
      })
      .subscribe(res => {
        productId = res.data.product_id;
      });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/products');
    expect(req.request.method).toBe('POST');
    expect(req.request.body.status).toBe('ACTIVE');
    expect(req.request.body.variants[0].attributes).toEqual({ Size: 'Small', Color: 'Red' });
    expect(req.request.body.variants[0].images).toBeUndefined();

    req.flush({
      status: 'success',
      message: 'Product created',
      data: {
        product_id: 'PROD000100',
        name: 'Rose Plant',
        status: 'ACTIVE',
        variants: [{ variant_id: 'VAR000100', variant_name: 'Small', is_default: true }]
      }
    });
    expect(productId).toBe('PROD000100');
  });

  it('should upload variant images as multipart/form-data with image_files and image_metadata', () => {
    const file = new File(['img-bytes'], 'rose.png', { type: 'image/png' });
    let succeeded = 0;

    service
      .uploadVariantImages('PROD000100', 'VAR000100', [
        {
          file,
          fileName: 'rose.png',
          altText: 'Rose Plant - Small',
          displayOrder: 1,
          isPrimary: true
        }
      ])
      .subscribe(res => {
        succeeded = res.succeeded;
      });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000100/variants/VAR000100/images'
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    const formData = req.request.body as FormData;
    expect(formData.getAll('image_files').length).toBe(1);
    expect(JSON.parse(String(formData.get('image_metadata')))).toEqual({
      images: [
        {
          file_name: 'rose.png',
          alt_text: 'Rose Plant - Small',
          display_order: 1,
          is_primary: true
        }
      ]
    });

    req.flush({
      results: [
        {
          index: 0,
          file_name: 'rose.png',
          status: 'success',
          image: {
            file_name: 'rose.png',
            alt_text: 'Rose Plant - Small',
            display_order: 1,
            is_primary: true,
            image_content_type: 'image/png',
            image_id: 'IMG001',
            variant_id: 'VAR000100'
          }
        }
      ],
      succeeded: 1,
      failed: 0
    });
    expect(succeeded).toBe(1);
  });

  it('should call PATCH /products/{product_id} to update status to ACTIVE', () => {
    let msg = '';

    service.update('PROD000100', { status: 'ACTIVE' }).subscribe(res => {
      msg = res.msg;
    });

    const req = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/products/PROD000100');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'ACTIVE' });

    req.flush({ status: 'Success', msg: 'Product updated' });
    expect(msg).toBe('Product updated');
  });

  it('should fetch product detail via GET /products/{product_id}', () => {
    let loadedName = '';
    service.getById('PROD000100', true).subscribe(detail => {
      loadedName = detail.name;
      expect(detail.status).toBe('Draft');
      expect(detail.variants.length).toBe(1);
      expect(detail.variants[0].images[0].imageId).toBe('IMG001');
    });

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000100?include_nonactive=true'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      created_at: '2026-12-12T10:00:00Z',
      modified_at: '2026-12-12T10:00:00Z',
      product_id: 'PROD000100',
      name: 'Rose Plant',
      description: 'Desc',
      category: { category_id: 'CAT001', name: 'Plants' },
      sub_category: null,
      status: 'DRAFT',
      variants: [
        {
          variant_id: 'VAR001',
          sku: 'RP-1',
          variant_name: 'Default',
          description: null,
          selling_price: 499,
          retail_price: 599,
          attributes: { Size: 'Small' },
          is_default: true,
          is_active: true,
          images: [
            {
              image_id: 'IMG001',
              file_name: 'rose.png',
              alt_text: null,
              display_order: 1,
              is_primary: true,
              image_content_type: 'image/png',
              image_data: 'iVBOR'
            }
          ]
        }
      ]
    });
    expect(loadedName).toBe('Rose Plant');
  });

  it('should call PATCH variants and DELETE variant image endpoints', () => {
    service
      .updateVariants('PROD000100', [{ variant_id: 'VAR001', selling_price: 550 }])
      .subscribe();

    const patchVarReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000100/variants'
    );
    expect(patchVarReq.request.method).toBe('PATCH');
    expect(patchVarReq.request.body).toEqual({
      variants: [{ variant_id: 'VAR001', selling_price: 550 }]
    });
    patchVarReq.flush({ status: 'Success', msg: 'Updated' });

    service.deleteVariantImage('PROD000100', 'VAR001', 'IMG001').subscribe();
    const delImgReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000100/variants/VAR001/images/IMG001'
    );
    expect(delImgReq.request.method).toBe('DELETE');
    delImgReq.flush({ status: 'Success', msg: 'Deleted' });
  });
});
