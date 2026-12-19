import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { CATEGORY_API, CategoryApi } from '../../../services/category-api';
import { ProductDetailDto } from '../../../services/product-api.service';
import { ProductForm } from './product-form';

const MOCK_PRODUCT_DETAIL: ProductDetailDto = {
  created_at: '2026-12-12T10:00:00Z',
  modified_at: '2026-12-12T10:00:00Z',
  product_id: 'PROD000200',
  name: 'Rose Plant',
  description: 'Vibrant red rose',
  category: { category_id: 'CAT001', name: 'Plants' },
  sub_category: { sub_category_id: 'SUB001', name: 'Flower Pots' },
  status: 'DRAFT',
  variants: [
    {
      variant_id: 'VAR200',
      sku: 'RP-01',
      variant_name: 'Small',
      description: 'Compact',
      selling_price: 399,
      retail_price: 499,
      attributes: { Size: 'Small' },
      is_default: true,
      is_active: true,
      images: [
        {
          image_id: 'IMG201',
          file_name: 'rose-1.png',
          alt_text: null,
          display_order: 1,
          is_primary: true,
          image_content_type: 'image/png',
          image_data: 'iVBOR'
        },
        {
          image_id: 'IMG202',
          file_name: 'rose-2.png',
          alt_text: null,
          display_order: 2,
          is_primary: false,
          image_content_type: 'image/png',
          image_data: 'iVBOR'
        }
      ]
    }
  ]
};

describe('ProductForm', () => {
  let component: ProductForm;
  let fixture: ComponentFixture<ProductForm>;
  let httpMock: HttpTestingController;
  let dialogCloseSpy: ReturnType<typeof vi.fn>;

  const mockCategoryApi: Partial<CategoryApi> = {
    getAll: () =>
      of([
        {
          id: 'CAT001',
          name: 'Plants',
          isActive: true,
          createdAt: '2026-01-01',
          subcategories: [{ id: 'SUB001', name: 'Flower Pots', isActive: true }]
        }
      ]),
    getSubcategories: () => of([{ id: 'SUB001', name: 'Flower Pots', isActive: true }])
  };

  beforeEach(async () => {
    dialogCloseSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ProductForm],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CATEGORY_API, useValue: mockCategoryApi },
        { provide: MatDialogRef, useValue: { close: dialogCloseSpy } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductForm);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should initialize in single variant mode with categories loaded', () => {
    expect(component.variantMode()).toBe('single');
    expect(component.categories().length).toBe(1);
    expect(component.variants().length).toBe(1);
    expect(component.variants()[0].name).toBe('Default');
    expect(component.variants()[0].isDefault).toBe(true);
    expect(component.basicForm.controls.subCategoryId.disabled).toBe(true);
  });

  it('should enable and load subcategories when a category is selected', () => {
    component.basicForm.controls.categoryId.setValue('CAT001');
    fixture.detectChanges();

    expect(component.basicForm.controls.subCategoryId.enabled).toBe(true);
    expect(component.subcategories().length).toBe(1);
    expect(component.subcategories()[0].name).toBe('Flower Pots');
  });

  it('should manage multiple variants with set-default and delete fallback', () => {
    component.setVariantMode('multiple');
    fixture.detectChanges();

    expect(component.variants().length).toBe(2);
    const [first, second] = component.variants();
    expect(first.isDefault).toBe(true);

    component.setDefaultVariant(second.uid);
    expect(component.variants().find(v => v.uid === second.uid)?.isDefault).toBe(true);
    expect(component.variants().find(v => v.uid === first.uid)?.isDefault).toBe(false);

    component.removeVariant(second.uid);
    expect(component.variants().length).toBe(1);
    expect(component.variants()[0].isDefault).toBe(true);
  });

  it('should prevent submission when required fields or images are missing', () => {
    component.submit();
    fixture.detectChanges();

    expect(component.errorMessage()).toContain('at least one image');
    expect(dialogCloseSpy).not.toHaveBeenCalled();
  });

  it('should not render status field in add product form', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[role="radiogroup"][aria-label="Product status"]')).toBeNull();
  });

  it('should save as DRAFT, upload images, and publish via PATCH when confirmed', () => {
    const dialog = (component as unknown as { dialog: MatDialog }).dialog;
    const dialogOpenSpy = vi
      .spyOn(dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(true) } as MatDialogRef<unknown>);

    component.basicForm.patchValue({
      name: 'Rose Plant',
      categoryId: 'CAT001',
      subCategoryId: 'SUB001',
      description: 'Beautiful rose plant.'
    });

    const variantUid = component.variants()[0].uid;
    const mockFile = new File(['bytes'], 'rose.png', { type: 'image/png' });

    component.updateVariantField(variantUid, 'sku', {
      target: { value: 'RP-001' }
    } as unknown as Event);
    component.updateVariantField(variantUid, 'sellingPrice', {
      target: { value: '499' }
    } as unknown as Event);
    component.updateVariantField(variantUid, 'retailPrice', {
      target: { value: '699' }
    } as unknown as Event);
    component.updateVariantAttributes(variantUid, [
      { key: 'Size', value: 'Small' },
      { key: 'Color', value: 'Red' }
    ]);
    component.updateVariantImages(variantUid, [
      {
        id: 'img-1',
        file: mockFile,
        fileName: 'rose.png',
        previewUrl: 'data:image/png;base64,abc',
        isPrimary: true,
        displayOrder: 1
      }
    ]);

    component.submit();

    const createReq = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/products');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      name: 'Rose Plant',
      description: 'Beautiful rose plant.',
      category_id: 'CAT001',
      sub_category_id: 'SUB001',
      status: 'DRAFT',
      variants: [
        {
          variant_name: 'Default',
          sku: 'RP-001',
          description: null,
          selling_price: 499,
          retail_price: 699,
          is_default: true,
          attributes: { Size: 'Small', Color: 'Red' }
        }
      ]
    });

    createReq.flush({
      status: 'success',
      message: 'Product created',
      data: {
        product_id: 'PROD000101',
        name: 'Rose Plant',
        status: 'DRAFT',
        variants: [{ variant_id: 'VAR000101', variant_name: 'Default', is_default: true }]
      }
    });

    const uploadReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000101/variants/VAR000101/images'
    );
    expect(uploadReq.request.method).toBe('POST');
    expect(uploadReq.request.body instanceof FormData).toBe(true);
    const formData = uploadReq.request.body as FormData;
    expect(formData.getAll('image_files').length).toBe(1);
    expect(JSON.parse(String(formData.get('image_metadata')))).toEqual({
      images: [
        {
          file_name: 'rose.png',
          alt_text: 'Rose Plant - Default',
          display_order: 1,
          is_primary: true
        }
      ]
    });

    uploadReq.flush({ results: [], succeeded: 1, failed: 0 });
    expect(dialogOpenSpy).toHaveBeenCalled();

    const patchReq = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/products/PROD000101');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ status: 'ACTIVE' });
    patchReq.flush({ status: 'Success', msg: 'Product updated' });

    expect(dialogCloseSpy).toHaveBeenCalledWith({
      saved: true,
      published: true,
      name: 'Rose Plant'
    });
  });

  it('should keep product as Draft when user declines publish prompt', () => {
    const dialog = (component as unknown as { dialog: MatDialog }).dialog;
    const dialogOpenSpy = vi
      .spyOn(dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(false) } as MatDialogRef<unknown>);

    component.basicForm.patchValue({
      name: 'Money Plant',
      categoryId: 'CAT001'
    });

    const variantUid = component.variants()[0].uid;
    const mockFile = new File(['bytes'], 'money.png', { type: 'image/png' });
    component.updateVariantField(variantUid, 'sellingPrice', {
      target: { value: '250' }
    } as unknown as Event);
    component.updateVariantImages(variantUid, [
      {
        id: 'img-1',
        file: mockFile,
        fileName: 'money.png',
        previewUrl: 'data:image/png;base64,abc',
        isPrimary: true,
        displayOrder: 1
      }
    ]);

    component.submit();

    const createReq = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/products');
    expect(createReq.request.body.status).toBe('DRAFT');
    createReq.flush({
      status: 'success',
      message: 'Product created',
      data: {
        product_id: 'PROD000102',
        name: 'Money Plant',
        status: 'DRAFT',
        variants: [{ variant_id: 'VAR000102', variant_name: 'Default', is_default: true }]
      }
    });

    const uploadReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000102/variants/VAR000102/images'
    );
    uploadReq.flush({ results: [], succeeded: 1, failed: 0 });

    expect(dialogOpenSpy).toHaveBeenCalled();
    httpMock.expectNone('http://192.168.1.6:8000/api/v1.0/products/PROD000102');
    expect(dialogCloseSpy).toHaveBeenCalledWith({
      saved: true,
      published: false,
      name: 'Money Plant'
    });
  });

  it('should reject non-integer prices', () => {
    const variantUid = component.variants()[0].uid;
    component.updateVariantField(variantUid, 'sellingPrice', {
      target: { value: '499.50' }
    } as unknown as Event);

    expect(component.getSellingPriceError(component.variants()[0])).toContain('whole number');
  });
});

describe('ProductForm (Edit Mode)', () => {
  let component: ProductForm;
  let fixture: ComponentFixture<ProductForm>;
  let httpMock: HttpTestingController;
  let dialogCloseSpy: ReturnType<typeof vi.fn>;

  const mockCategoryApi: Partial<CategoryApi> = {
    getAll: () =>
      of([
        {
          id: 'CAT001',
          name: 'Plants',
          isActive: true,
          createdAt: '2026-01-01',
          subcategories: [{ id: 'SUB001', name: 'Flower Pots', isActive: true }]
        }
      ]),
    getSubcategories: () => of([{ id: 'SUB001', name: 'Flower Pots', isActive: true }])
  };

  beforeEach(async () => {
    dialogCloseSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ProductForm],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CATEGORY_API, useValue: mockCategoryApi },
        { provide: MAT_DIALOG_DATA, useValue: { productId: 'PROD000200' } },
        { provide: MatDialogRef, useValue: { close: dialogCloseSpy } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductForm);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const getReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200?include_nonactive=true'
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush(MOCK_PRODUCT_DETAIL);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should show status selector and load existing product data in edit mode', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.isEditMode()).toBe(true);
    expect(compiled.querySelector('.product-dialog-title')?.textContent?.trim()).toBe('Edit Product');
    expect(compiled.querySelector('[role="radiogroup"][aria-label="Product status"]')).toBeTruthy();
    expect(component.basicForm.controls.name.value).toBe('Rose Plant');
    expect(component.basicForm.controls.status.value).toBe('Draft');
    expect(component.variants()[0].images.length).toBe(2);
    expect(component.variants()[0].images[0].isExisting).toBe(true);
  });

  it('should only call PATCH product, PATCH variant, and DELETE image on save', () => {
    component.setStatus('Active');
    const variantUid = component.variants()[0].uid;
    component.updateVariantField(variantUid, 'sellingPrice', {
      target: { value: '450' }
    } as unknown as Event);

    // Queue deletion of IMG202 — must NOT fire DELETE immediately
    const remaining = component.variants()[0].images.filter(img => img.imageId !== 'IMG202');
    component.updateVariantImages(variantUid, remaining);
    httpMock.expectNone(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200/variants/VAR200/images/IMG202'
    );

    component.submit();

    const patchProductReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200'
    );
    expect(patchProductReq.request.method).toBe('PATCH');
    expect(patchProductReq.request.body).toEqual({ status: 'ACTIVE' });

    const patchVarReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200/variants'
    );
    expect(patchVarReq.request.method).toBe('PATCH');
    expect(patchVarReq.request.body).toEqual({
      variants: [{ variant_id: 'VAR200', selling_price: 450 }]
    });

    const delImgReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200/variants/VAR200/images/IMG202'
    );
    expect(delImgReq.request.method).toBe('DELETE');

    patchProductReq.flush({ status: 'Success', msg: 'Updated' });
    patchVarReq.flush({ status: 'Success', msg: 'Updated' });
    delImgReq.flush({ status: 'Success', msg: 'Deleted' });

    expect(dialogCloseSpy).toHaveBeenCalledWith({
      saved: true,
      updated: true,
      name: 'Rose Plant'
    });
  });

  it('should keep dialog open, show error, and reload product when one update fails', () => {
    component.setStatus('Active');
    const variantUid = component.variants()[0].uid;
    component.updateVariantField(variantUid, 'sellingPrice', {
      target: { value: '450' }
    } as unknown as Event);

    component.submit();

    const patchProductReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200'
    );
    const patchVarReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200/variants'
    );

    patchProductReq.flush({ status: 'Success', msg: 'Updated' });
    patchVarReq.flush({ detail: 'Invalid price' }, { status: 400, statusText: 'Bad Request' });

    expect(dialogCloseSpy).not.toHaveBeenCalled();
    expect(component.errorMessage()).toContain('Some changes were saved and reloaded');
    expect(component.errorMessage()).toContain('Invalid price');

    const reloadReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/products/PROD000200?include_nonactive=true'
    );
    expect(reloadReq.request.method).toBe('GET');
    reloadReq.flush({
      ...MOCK_PRODUCT_DETAIL,
      status: 'ACTIVE'
    });

    expect(component.basicForm.controls.status.value).toBe('Active');
    expect(component.variants()[0].sellingPrice).toBe('399');
  });
});
