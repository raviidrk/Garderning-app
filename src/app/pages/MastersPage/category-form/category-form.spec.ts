import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { CategoryForm } from './category-form';
import { CATEGORY_API } from '../../../services/category-api';
import { CategoryService } from '../../../services/category.service';

describe('CategoryForm', () => {
  let component: CategoryForm;
  let fixture: ComponentFixture<CategoryForm>;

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

    fixture = TestBed.createComponent(CategoryForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create with Angular Material form controls', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('mat-form-field').length).toBe(2);
    expect(compiled.querySelector('input[type="file"]')).toBeTruthy();
    expect(compiled.querySelector('mat-slide-toggle')).toBeTruthy();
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
});
