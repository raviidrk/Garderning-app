import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { CategoryList } from './category-list';
import { CATEGORY_API } from '../../../services/category-api';
import { CategoryService } from '../../../services/category.service';

describe('CategoryList', () => {
  let component: CategoryList;
  let fixture: ComponentFixture<CategoryList>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryList],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CATEGORY_API, useClass: CategoryService }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CategoryList);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const req = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true&offset=0&limit=100'
    );
    req.flush([
      {
        id: 'CAT000001',
        name: 'Vegetables',
        description: 'Vegetable',
        image_data: '',
        is_active: true
      },
      {
        id: 'CAT000002',
        name: 'Herbs',
        description: 'Fresh herbs',
        image_data: '',
        is_active: false
      }
    ]);

    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create and render both active and inactive categories without status toggle icon', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('mat-card')).toBeTruthy();
    expect(compiled.querySelector('table[mat-table]')).toBeTruthy();
    expect(component.categories().length).toBe(2);
    expect(component.categories()[0].name).toBe('Vegetables');
    expect(component.categories()[1].isActive).toBe(false);
    expect(compiled.querySelector('button[aria-label="Change category status"]')).toBeNull();
    expect(compiled.querySelector('button[aria-label="Activate category"]')).toBeTruthy();
    const categoryRows = compiled.querySelectorAll('tr.category-row');
    expect(
      (categoryRows[0].querySelector('button[aria-label="Edit category"]') as HTMLButtonElement).disabled
    ).toBe(false);
    expect(
      (categoryRows[1].querySelector('button[aria-label="Edit category"]') as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('should filter categories by name or description on the client', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const search = compiled.querySelector('input[aria-label="Search categories"]') as HTMLInputElement;

    search.value = 'fresh';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.category-row').length).toBe(1);
    expect(compiled.querySelector('.category-name')?.textContent?.trim()).toBe('Herbs');

    search.value = 'not found';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(compiled.querySelectorAll('tr.category-row').length).toBe(0);
    expect(compiled.querySelector('.empty-cell')?.textContent?.trim()).toBe(
      'No categories match your search.'
    );
  });

  it('should reactivate an inactive category and refresh the list', () => {
    component.activateCategory(component.categories()[1]);

    const patchReq = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000002');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body.is_active).toBe(true);
    patchReq.flush({
      id: 'CAT000002',
      name: 'Herbs',
      description: 'Fresh herbs',
      image_data: '',
      is_active: true
    });

    const reloadReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true&offset=0&limit=100'
    );
    reloadReq.flush([
      {
        id: 'CAT000001',
        name: 'Vegetables',
        is_active: true
      },
      {
        id: 'CAT000002',
        name: 'Herbs',
        is_active: true
      }
    ]);

    expect(component.categories()[1].isActive).toBe(true);
  });

  it('should soft delete active category by patching is_active to false', () => {
    const dialog = (component as unknown as { dialog: MatDialog }).dialog;
    const dialogSpy = vi
      .spyOn(dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(true) } as MatDialogRef<unknown>);

    component.deleteCategory(component.categories()[0]);

    const patchReq = httpMock.expectOne('http://192.168.1.6:8000/api/v1.0/category/CAT000001');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body.is_active).toBe(false);
    patchReq.flush({
      id: 'CAT000001',
      name: 'Vegetables',
      description: 'Vegetable',
      image_data: '',
      is_active: false
    });

    const reloadReq = httpMock.expectOne(
      'http://192.168.1.6:8000/api/v1.0/category?include_inactive=true&offset=0&limit=100'
    );
    reloadReq.flush([]);
    expect(dialogSpy).toHaveBeenCalled();
  });
});
