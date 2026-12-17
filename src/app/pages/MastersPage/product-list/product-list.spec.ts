import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { ProductList } from './product-list';

describe('ProductList', () => {
  let component: ProductList;
  let fixture: ComponentFixture<ProductList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductList],
      providers: [provideNoopAnimations()]
    }).compileComponents();

    fixture = TestBed.createComponent(ProductList);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create and render expected columns without an image column', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;

    const headerLabels = Array.from(compiled.querySelectorAll('th.product-header-cell')).map(cell =>
      cell.textContent?.trim()
    );

    expect(headerLabels).toEqual([
      'Name',
      'Category',
      'Sub Category',
      'Status',
      'No. of Variants',
      'Actions'
    ]);
    expect(headerLabels).not.toContain('Image');
    expect(compiled.querySelectorAll('tr.product-row').length).toBe(6);
    expect(compiled.querySelector('.table-summary')?.textContent?.trim()).toBe(
      'Showing 1–6 of 6 products'
    );
  });

  it('should filter products by search term, category, subcategory, and status', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    const search = compiled.querySelector('input[aria-label="Search products"]') as HTMLInputElement;
    search.value = 'plant';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.product-row').length).toBe(3);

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

  it('should delete a product when confirmed in the dialog', () => {
    const dialog = (component as unknown as { dialog: MatDialog }).dialog;
    const dialogSpy = vi
      .spyOn(dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(true) } as MatDialogRef<unknown>);

    const target = component.products()[0];
    component.deleteProduct(target);
    fixture.detectChanges();

    expect(dialogSpy).toHaveBeenCalled();
    expect(component.products().length).toBe(5);
    expect(component.products().some(item => item.id === target.id)).toBe(false);
  });

  it('should paginate products when total exceeds page size', () => {
    component.products.update(items => [
      ...items,
      {
        id: 'PRD000007',
        name: 'Peace Lily',
        category: 'Plants',
        subCategory: 'Indoor Plants',
        status: 'Active',
        variantCount: 2
      }
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.totalPages()).toBe(2);
    expect(compiled.querySelectorAll('tr.product-row').length).toBe(6);
    expect(compiled.querySelector('.table-summary')?.textContent?.trim()).toBe(
      'Showing 1–6 of 7 products'
    );

    component.changePage(1);
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.product-row').length).toBe(1);
    expect(compiled.querySelector('.product-name')?.textContent?.trim()).toBe('Peace Lily');
    expect(compiled.querySelector('.table-summary')?.textContent?.trim()).toBe(
      'Showing 7–7 of 7 products'
    );
  });
});
