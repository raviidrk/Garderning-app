import { API_BASE_URL } from '../../../services/auth.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { CategoryForm } from './category-form';
import { CATEGORY_API } from '../../../services/category-api';
import { CategoryService } from '../../../services/category.service';

describe('CategoryForm', () => {
  let component: CategoryForm;
  let fixture: ComponentFixture<CategoryForm>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryForm],
      providers: [
        provideNoopAnimations(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CATEGORY_API, useClass: CategoryService }
      ]
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CategoryForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create with Angular Material form controls and subcategories section without active toggle', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('mat-form-field').length).toBe(2);
    expect(compiled.querySelector('input[type="file"]')).toBeTruthy();
    expect(compiled.querySelector('mat-slide-toggle')).toBeNull();
    expect(compiled.querySelector('.subcategories-section')).toBeTruthy();
    expect(component.subcategoryControls.length).toBe(1);
    expect(component.subcategoriesExpanded()).toBe(false);
    expect(compiled.querySelector('.subcategories-body')).toBeNull();

    component.addSubcategory();
    fixture.detectChanges();
    expect(component.subcategoryControls.length).toBe(2);
    expect(component.subcategoriesExpanded()).toBe(true);

    component.removeSubcategory(1);
    fixture.detectChanges();
    expect(component.subcategoryControls.length).toBe(1);
  });

  it('should require an image when creating a new category', () => {
    component.form.patchValue({ name: 'Seeds' });
    component.submit();
    fixture.detectChanges();

    expect(component.imageError()).toBe('Category image is required.');
    httpMock.expectNone(`${API_BASE_URL}/category`);
  });

  it('should update image preview signal immediately on file select and clear on remove', async () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const OriginalFileReader = globalThis.FileReader;

    class MockFileReader {
      result: string | ArrayBuffer | null = null;
      onload: (() => void) | null = null;

      readAsDataURL(): void {
        this.result = dataUrl;
        this.onload?.();
      }
    }

    globalThis.FileReader = MockFileReader as unknown as typeof FileReader;

    try {
      const file = new File(['dummy'], 'veg.png', { type: 'image/png' });
      const fakeInput = {
        files: [file],
        value: 'C:\\fakepath\\veg.png'
      } as unknown as HTMLInputElement;

      component.onImageFileSelected({ target: fakeInput } as unknown as Event);
      expect(fakeInput.value).toBe('');
      expect(component.imagePreviewUrl()).toBe(dataUrl);
      expect(component.form.controls.imageData.value).toBe('iVBORw0KGgo=');
      expect(component.form.controls.imageContentType.value).toBe('image/png');

      fixture.detectChanges();
      await fixture.whenStable();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('img.category-preview')?.getAttribute('src')).toBe(dataUrl);

      component.clearImage();
      expect(component.imagePreviewUrl()).toBe('');
      fixture.detectChanges();
      expect(compiled.querySelector('img.category-preview')).toBeNull();
    } finally {
      globalThis.FileReader = OriginalFileReader;
    }
  });

  it('should reject images larger than 1.5 MB', () => {
    const oversizedBytes = new Uint8Array(Math.floor(1.5 * 1024 * 1024) + 1);
    const oversizedFile = new File([oversizedBytes], 'large.png', { type: 'image/png' });
    const fakeInput = {
      files: [oversizedFile],
      value: 'C:\\fakepath\\large.png'
    } as unknown as HTMLInputElement;

    component.onImageFileSelected({ target: fakeInput } as unknown as Event);

    expect(fakeInput.value).toBe('');
    expect(component.imagePreviewUrl()).toBe('');
    expect(component.imageError()).toBe('Image size must be 1.5 MB or less.');

    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Image size must be 1.5 MB or less.');
  });

  it('should populate existing subcategories on edit and require name only when description is entered', () => {
    component.category = {
      id: 'CAT000001',
      name: 'Garden Tools',
      description: 'Gardening equipment',
      isActive: true,
      createdAt: '2026-12-16T18:08:49.171Z',
      subcategories: [
        {
          id: 'SUB000001',
          categoryId: 'CAT000001',
          name: 'Hand Tools',
          description: 'Small hand tools',
          isActive: true
        }
      ]
    };

    component.ngOnChanges({
      category: {
        currentValue: component.category,
        previousValue: null,
        firstChange: false,
        isFirstChange: () => false
      }
    });
    fixture.detectChanges();

    expect(component.subcategoryControls.length).toBe(1);
    expect(component.subcategoryControls.at(0).controls.id.value).toBe('SUB000001');
    expect(component.subcategoryControls.at(0).controls.name.value).toBe('Hand Tools');

    component.addSubcategory();
    component.subcategoryControls.at(1).controls.description.setValue('Missing name');
    component.submit();
    fixture.detectChanges();

    expect(component.errorMessage()).toContain('subcategory name');
  });

  it('should disable inactive subcategory fields and reactivate via PATCH /subcategory/{id}', () => {
    component.category = {
      id: 'CAT000001',
      name: 'Garden Tools',
      isActive: true,
      createdAt: '2026-12-16T18:08:49.171Z',
      subcategories: [
        {
          id: 'SUB000001',
          name: 'Inactive Tools',
          description: 'Unavailable tools',
          isActive: false
        }
      ]
    };

    component.ngOnChanges({
      category: {
        currentValue: component.category,
        previousValue: null,
        firstChange: false,
        isFirstChange: () => false
      }
    });
    fixture.detectChanges();

    const subcategory = component.subcategoryControls.at(0);
    expect(subcategory.controls.name.disabled).toBe(true);
    expect(subcategory.controls.description.disabled).toBe(true);
    expect(
      (fixture.nativeElement.querySelector(
        'button[aria-label="Activate subcategory"]'
      ) as HTMLButtonElement).disabled
    ).toBe(false);
    expect(fixture.nativeElement.querySelector('button[aria-label="Remove subcategory"]')).toBeNull();

    component.activateSubcategory(0);
    const req = httpMock.expectOne(`${API_BASE_URL}/subcategory/SUB000001`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ is_active: true });
    req.flush({ status: 'Success', msg: 'Subcategory updated' });
    fixture.detectChanges();

    expect(subcategory.controls.isActive.value).toBe(true);
    expect(subcategory.controls.name.enabled).toBe(true);
    expect(subcategory.controls.description.enabled).toBe(true);
    expect(fixture.nativeElement.querySelector('button[aria-label="Activate subcategory"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('button[aria-label="Remove subcategory"]')).toBeTruthy();
  });
});
