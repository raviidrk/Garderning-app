import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { SubcategoryList } from './subcategory-list';
import { CategoryForm } from '../category-form/category-form';
import { CATEGORY_API } from '../../../services/category-api';
import { CategoryService } from '../../../services/category.service';

describe('SubcategoryList', () => {
  let component: SubcategoryList;
  let fixture: ComponentFixture<SubcategoryList>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubcategoryList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CATEGORY_API, useClass: CategoryService },
        { provide: MatDialogRef, useValue: { close: vi.fn() } }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SubcategoryList);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=false&offset=0&limit=100'
    );
    expect(req.request.method).toBe('GET');
    req.flush([
      {
        id: 'CAT000001',
        name: 'Garden Tools',
        is_active: true,
        subcategories: Array.from({ length: 7 }, (_value, index) => ({
          id: `SUB00000${index + 1}`,
          category_id: 'CAT000001',
          name: index === 6 ? 'Watering Can' : `Tool ${index + 1}`,
          is_active: true
        }))
      },
      {
        id: 'CAT000002',
        name: 'Plants',
        is_active: true,
        subcategories: [
          { id: 'SUB000008', category_id: 'CAT000002', name: 'Indoor Plants', is_active: true }
        ]
      }
    ]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('searches and paginates all subcategories in the frontend', () => {
    expect(component.filteredRows().length).toBe(8);
    expect(component.visibleRows().length).toBe(6);

    component.changePage(1);
    expect(component.visibleRows().length).toBe(2);

    const search = fixture.nativeElement.querySelector(
      'input[aria-label="Search subcategories"]'
    ) as HTMLInputElement;
    search.value = 'watering';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.filteredRows().map(row => row.name)).toEqual(['Watering Can']);
    expect(component.pageIndex()).toBe(0);
  });

  it('reloads subcategories in the open dialog after the category editor saves', () => {
    const dialog = (component as unknown as { dialog: MatDialog }).dialog;
    const openSpy = vi.spyOn(dialog, 'open').mockReturnValue({
      afterClosed: () => of(true)
    } as MatDialogRef<unknown>);

    const row = component.visibleRows()[0];
    component.editCategory(row);
    expect(openSpy).toHaveBeenCalledWith(
      CategoryForm,
      expect.objectContaining({ data: { category: row.category } })
    );

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=false&offset=0&limit=100'
    );
    req.flush([
      {
        id: 'CAT000001',
        name: 'Updated Garden Tools',
        is_active: true,
        subcategories: [
          {
            id: 'SUB000001',
            category_id: 'CAT000001',
            name: 'Updated Tool',
            is_active: true
          }
        ]
      }
    ]);

    expect(component.categories()[0].name).toBe('Updated Garden Tools');
    expect(component.visibleRows()[0].name).toBe('Updated Tool');
  });

  it('opens the category editor with the selected category from a subcategory row', async () => {
    fixture.detectChanges();
    const editButton = fixture.nativeElement.querySelector(
      'button[aria-label="Edit category"]'
    ) as HTMLButtonElement;
    editButton.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const title = document.body.querySelector('.category-dialog-title');
    const categoryName = document.body.querySelector(
      '#category-name-input'
    ) as HTMLInputElement | null;
    expect(title?.textContent?.trim()).toBe('Edit Category');
    expect(categoryName?.value).toBe('Garden Tools');

    TestBed.inject(MatDialog).closeAll();
  });

  it('reactivates an inactive subcategory through its category and refreshes the list', () => {
    const category = component.categories()[0];
    component.categories.set([{
      ...category,
      subcategories: [
        { id: 'SUB000001', name: 'Hand Tools', isActive: false }
      ]
    }]);

    component.activateSubcategory(component.filteredRows()[0]);

    const patchReq = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body.subcategories).toEqual([
      { id: 'SUB000001', name: 'Hand Tools', description: '', is_active: true }
    ]);
    patchReq.flush({
      id: 'CAT000001',
      name: 'Garden Tools',
      is_active: true,
      subcategories: [
        { id: 'SUB000001', category_id: 'CAT000001', name: 'Hand Tools', is_active: true }
      ]
    });

    const reloadReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=false&offset=0&limit=100'
    );
    reloadReq.flush([
      {
        id: 'CAT000001',
        name: 'Garden Tools',
        is_active: true,
        subcategories: [
          { id: 'SUB000001', category_id: 'CAT000001', name: 'Hand Tools', is_active: true }
        ]
      }
    ]);

    expect(component.filteredRows()[0].isActive).toBe(true);
  });

  it('disables edit and delete for inactive subcategories while allowing activation', () => {
    const category = component.categories()[0];
    component.categories.set([{
      ...category,
      subcategories: [
        { id: 'SUB000001', name: 'Hand Tools', isActive: false }
      ]
    }]);
    fixture.detectChanges();

    const editButton = fixture.nativeElement.querySelector(
      'button[aria-label="Edit category"]'
    ) as HTMLButtonElement;
    const deleteButton = fixture.nativeElement.querySelector(
      'button[aria-label="Delete subcategory"]'
    ) as HTMLButtonElement;
    const activateButton = fixture.nativeElement.querySelector(
      'button[aria-label="Activate subcategory"]'
    ) as HTMLButtonElement;

    expect(editButton.disabled).toBe(true);
    expect(deleteButton.disabled).toBe(true);
    expect(activateButton.disabled).toBe(false);
  });
});
