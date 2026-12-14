import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { CategoryForm } from './category-form';
import { CATEGORY_API } from '../../../services/category-api';
import { MockCategoryService } from '../../../services/mock-category.service';

describe('CategoryForm', () => {
  let component: CategoryForm;
  let fixture: ComponentFixture<CategoryForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryForm],
      providers: [
        provideNoopAnimations(),
        { provide: CATEGORY_API, useClass: MockCategoryService }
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
    expect(compiled.querySelectorAll('mat-form-field').length).toBe(4);
    expect(compiled.querySelector('mat-slide-toggle')).toBeTruthy();
  });
});
