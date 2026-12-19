import { API_BASE_URL } from '../../../services/auth.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { ProductApiDto } from '../../../services/product-api.service';
import { ProductList } from './product-list';

const PRODUCTS_API_URL = `${API_BASE_URL}/products?include_archived=true`;

const MOCK_API_PRODUCTS: ProductApiDto[] = [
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
    name: 'Rose Plant',
    description: 'Flowering rose plant',
    category: {
      category_id: 'CAT000001',
      name: 'Plants'
    },
    sub_category: {
      sub_category_id: 'SUB000001',
      name: 'Flower Pots'
    },
    status: 'DRAFT',
    variant_count: 4,
    primary_image: {
      image_id: 'IMG000002',
      image_data: 'UklGRh4AAABXRUJQVlA4',
      image_content_type: 'image/webp'
    }
  },
  {
    product_id: 'PROD000003',
    name: 'Garden Trowel',
    category: {
      category_id: 'CAT000003',
      name: 'Garden Tools'
    },
    sub_category: {
      sub_category_id: 'SUB000002',
      name: 'Hand Tools'
    },
    status: 'ACTIVE',
    variant_count: 2
  },
  {
    product_id: 'PROD000004',
    name: 'Terracotta Pot',
    category: {
      category_id: 'CAT000004',
      name: 'Pots & Planters'
    },
    sub_category: {
      sub_category_id: 'SUB000003',
      name: 'Pots'
    },
    status: 'ARCHIVED',
    variant_count: 5
  },
  {
    product_id: 'PROD000005',
    name: 'Money Plant',
    category: {
      category_id: 'CAT000001',
      name: 'Plants'
    },
    sub_category: {
      sub_category_id: 'SUB000004',
      name: 'Indoor Plants'
    },
    status: 'ACTIVE',
    variant_count: 3
  },
  {
    product_id: 'PROD000006',
    name: 'Solar Lantern',
    category: {
      category_id: 'CAT000005',
      name: 'Garden Decor'
    },
    sub_category: {
      sub_category_id: 'SUB000005',
      name: 'Lighting'
    },
    status: 'DRAFT',
    variant_count: 2
  }
];

describe('ProductList', () => {
  let component: ProductList;
  let fixture: ComponentFixture<ProductList>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductList],
      providers: [provideNoopAnimations(), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductList);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushProducts(data: ProductApiDto[] = MOCK_API_PRODUCTS): void {
    const req = httpMock.expectOne(PRODUCTS_API_URL);
    expect(req.request.method).toBe('GET');
    req.flush({ data });
    fixture.detectChanges();
  }

  it('should load products from API and render the image column', () => {
    flushProducts();
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;

    const headerLabels = Array.from(compiled.querySelectorAll('th.product-header-cell')).map(cell =>
      cell.textContent?.trim()
    );

    expect(headerLabels).toEqual([
      'Image',
      'Name',
      'Category',
      'Sub Category',
      'Status',
      'No. of Variants',
      'Actions'
    ]);
    expect(compiled.querySelectorAll('tr.product-row').length).toBe(5);
    expect(compiled.querySelectorAll('.product-placeholder').length).toBe(4);
    expect(compiled.querySelectorAll('img.product-thumbnail').length).toBe(1);
    expect(compiled.querySelector('img.product-thumbnail')?.getAttribute('src')).toBe(
      'data:image/webp;base64,UklGRh4AAABXRUJQVlA4'
    );
    expect(compiled.querySelector('.col-subcategory .product-meta')?.textContent?.trim()).toBe('—');
    expect(component.subcategoryOptions()).not.toContain('');
    expect(compiled.querySelector('mat-paginator')).toBeTruthy();
    expect(component.paginator()?.pageSizeOptions).toEqual([5, 10, 20]);
    expect(compiled.querySelector('.mat-mdc-paginator-range-label')?.textContent?.trim()).toBe(
      '1 – 5 of 6'
    );
  });

  it('should show an error banner when loading products fails', () => {
    const req = httpMock.expectOne(PRODUCTS_API_URL);
    req.flush({ detail: 'Failed to load products' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.loading()).toBe(false);
    expect(compiled.querySelector('.error-banner')?.textContent).toContain('Failed to load products');
  });

  it('should filter products by search term, category, subcategory, and status', () => {
    flushProducts();
    const compiled = fixture.nativeElement as HTMLElement;

    const search = compiled.querySelector('input[aria-label="Search products"]') as HTMLInputElement;
    search.value = 'plant';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.product-row').length).toBe(4);

    const statusSelect = compiled.querySelector(
      'select[aria-label="Filter by status"]'
    ) as HTMLSelectElement;
    statusSelect.value = 'Draft';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.product-row').length).toBe(1);
    expect(compiled.querySelector('.product-name')?.textContent?.trim()).toBe('Rose Plant');

    search.value = 'nonexistent';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.product-row').length).toBe(0);
    expect(compiled.querySelector('.empty-cell')?.textContent?.trim()).toBe(
      'No products match your search or filters.'
    );
  });

  it('should reset subcategory selection if selected category has no matching subcategory', () => {
    flushProducts();
    const compiled = fixture.nativeElement as HTMLElement;
    const categorySelect = compiled.querySelector(
      'select[aria-label="Filter by category"]'
    ) as HTMLSelectElement;
    const subcategorySelect = compiled.querySelector(
      'select[aria-label="Filter by subcategory"]'
    ) as HTMLSelectElement;

    subcategorySelect.value = 'Indoor Plants';
    subcategorySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(component.selectedSubcategory()).toBe('Indoor Plants');

    categorySelect.value = 'Garden Tools';
    categorySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.selectedSubcategory()).toBe('');
    expect(compiled.querySelectorAll('tr.product-row').length).toBe(1);
    expect(compiled.querySelector('.product-name')?.textContent?.trim()).toBe('Garden Trowel');
  });

  it('should not render a delete button for products', () => {
    flushProducts();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('button[aria-label="Delete product"]')).toBeNull();
    expect(compiled.querySelectorAll('button[aria-label="Edit product"]').length).toBe(5);
  });

  it('should open edit dialog with productId when edit is clicked', () => {
    flushProducts();
    const dialog = (component as unknown as { dialog: MatDialog }).dialog;
    const dialogSpy = vi
      .spyOn(dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(false) } as MatDialogRef<unknown>);

    const target = component.products()[0];
    component.editProduct(target);

    expect(dialogSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ data: { productId: target.id } })
    );
  });

  it('should paginate products using mat-paginator', () => {
    flushProducts();
    const compiled = fixture.nativeElement as HTMLElement;
    const paginator = component.paginator();
    expect(paginator).toBeTruthy();
    expect(paginator?.pageSizeOptions).toEqual([5, 10, 20]);
    expect(compiled.querySelectorAll('tr.product-row').length).toBe(5);
    expect(compiled.querySelector('.mat-mdc-paginator-range-label')?.textContent?.trim()).toBe(
      '1 – 5 of 6'
    );

    paginator?.nextPage();
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.product-row').length).toBe(1);
    expect(compiled.querySelector('.product-name')?.textContent?.trim()).toBe('Solar Lantern');
    expect(compiled.querySelector('.mat-mdc-paginator-range-label')?.textContent?.trim()).toBe(
      '6 – 6 of 6'
    );
  });
});
