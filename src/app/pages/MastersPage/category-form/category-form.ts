import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  ViewChild,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import {
  Category,
  CategoryRequest,
  Subcategory,
  SubcategoryRequest
} from '../../../models/category.model';

import {
  CATEGORY_API
} from '../../../services/category-api';

export interface CategoryFormDialogData {
  category?: Category | null;
}

type SubcategoryFormGroup = FormGroup<{
  id: FormControl<string>;
  name: FormControl<string>;
  description: FormControl<string>;
  isActive: FormControl<boolean>;
}>;

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './category-form.html',
  styleUrl: './category-form.css'
})
export class CategoryForm implements OnInit, OnChanges {

  @Input() category: Category | null = null;

  @Output() saved = new EventEmitter<void>();

  @Output() cancelled = new EventEmitter<void>();

  private fb = inject(FormBuilder);

  private categoryApi = inject(CATEGORY_API);

  private cdr = inject(ChangeDetectorRef);

  private dialogRef = inject(MatDialogRef<CategoryForm, boolean>, { optional: true });

  private dialogData = inject<CategoryFormDialogData | null>(MAT_DIALOG_DATA, { optional: true });

  @ViewChild('imageFileInput') private imageFileInput?: ElementRef<HTMLInputElement>;

  readonly maxImageSizeBytes = 1.5 * 1024 * 1024;

  loading = signal(false);

  errorMessage = signal('');

  imageError = signal('');

  imagePreviewUrl = signal('');

  subcategoriesExpanded = signal(false);

  subcategoryRows = signal<SubcategoryFormGroup[]>([]);

  form = this.fb.nonNullable.group({

    name: ['', [
      Validators.required,
      Validators.maxLength(150)
    ]],

    description: ['', Validators.maxLength(500)],

    imageUrl: [''],

    imageData: [''],

    imageContentType: [''],

    isActive: [true],

    subcategories: this.fb.array<SubcategoryFormGroup>([])
  });

  get subcategoryControls(): FormArray<SubcategoryFormGroup> {
    return this.form.controls.subcategories;
  }

  private createSubcategoryGroup(subcategory?: Partial<Subcategory>): SubcategoryFormGroup {
    const group = this.fb.nonNullable.group({
      id: [subcategory?.id ?? ''],
      name: [subcategory?.name ?? '', Validators.maxLength(150)],
      description: [subcategory?.description ?? '', Validators.maxLength(500)],
      isActive: [subcategory?.isActive ?? true]
    });

    if (!group.controls.isActive.value) {
      group.controls.name.disable();
      group.controls.description.disable();
    }

    return group;
  }

  ngOnInit(): void {
    if (this.dialogData && 'category' in this.dialogData) {
      this.category = this.dialogData.category ?? null;
    }
    this.loadCategory();
  }

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['category']) {
      this.loadCategory();
    }
  }

  private loadCategory(): void {
    this.subcategoryControls.clear();
    if (this.category?.subcategories?.length) {
      for (const sub of this.category.subcategories) {
        this.subcategoryControls.push(this.createSubcategoryGroup(sub));
      }
    } else {
      this.subcategoryControls.push(this.createSubcategoryGroup());
    }
    this.syncSubcategoryRows();
    this.subcategoriesExpanded.set(this.category !== null);

    if (this.category) {
      const preview = this.category.imageUrl ?? '';

      this.form.patchValue({
        name: this.category.name,
        description: this.category.description ?? '',
        imageUrl: preview,
        imageData: this.category.imageData ?? '',
        imageContentType: this.category.imageContentType ?? '',
        isActive: this.category.isActive
      });
      this.imagePreviewUrl.set(preview);

    } else {

      this.form.patchValue({
        name: '',
        description: '',
        imageUrl: '',
        imageData: '',
        imageContentType: '',
        isActive: true
      });
      this.form.markAsPristine();
      this.form.markAsUntouched();
      this.imagePreviewUrl.set('');
    }

    if (this.imageFileInput) {
      this.imageFileInput.nativeElement.value = '';
    }
    this.imageError.set('');
    this.errorMessage.set('');
  }

  private syncSubcategoryRows(): void {
    this.subcategoryRows.set([...this.subcategoryControls.controls]);
    this.cdr.markForCheck();
  }

  toggleSubcategories(): void {
    this.subcategoriesExpanded.update(expanded => !expanded);
  }

  addSubcategory(): void {
    this.subcategoryControls.push(this.createSubcategoryGroup());
    this.subcategoriesExpanded.set(true);
    this.syncSubcategoryRows();
  }

  removeSubcategory(index: number): void {
    this.subcategoryControls.removeAt(index);
    this.syncSubcategoryRows();
  }

  activateSubcategory(index: number): void {
    const subcategory = this.subcategoryControls.at(index);
    if (!subcategory || subcategory.controls.isActive.value || this.loading()) {
      return;
    }

    const subcategoryId = subcategory.controls.id.value.trim();
    if (this.category && subcategoryId) {
      this.loading.set(true);
      this.errorMessage.set('');
      this.categoryApi.updateSubcategory(subcategoryId, { isActive: true }).subscribe({
        next: () => {
          subcategory.controls.isActive.setValue(true);
          subcategory.controls.name.enable();
          subcategory.controls.description.enable();
          this.loading.set(false);
          this.syncSubcategoryRows();
        },
        error: error => {
          this.loading.set(false);
          this.errorMessage.set(error.message || 'Unable to activate subcategory.');
        }
      });
      return;
    }

    subcategory.controls.isActive.setValue(true);
    subcategory.controls.name.enable();
    subcategory.controls.description.enable();
    this.syncSubcategoryRows();
  }

  onImageFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    if (file.size > this.maxImageSizeBytes) {
      this.imageError.set('Image size must be 1.5 MB or less.');
      this.cdr.markForCheck();
      return;
    }

    this.imageError.set('');

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Match = /^data:([^;]+);base64,(.*)$/s.exec(result);

      this.form.patchValue({
        imageUrl: result,
        imageContentType: base64Match?.[1] || file.type || 'image/jpeg',
        imageData: base64Match?.[2] || ''
      });
      this.imagePreviewUrl.set(result);
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(file);
  }

  clearImage(): void {
    this.form.patchValue({
      imageUrl: '',
      imageData: '',
      imageContentType: ''
    });
    this.imagePreviewUrl.set('');
    this.imageError.set('');
    if (this.imageFileInput) {
      this.imageFileInput.nativeElement.value = '';
    }
    this.cdr.markForCheck();
  }

  isSubcategoryNameMissing(subGroup: SubcategoryFormGroup): boolean {
    const nameEmpty = !subGroup.controls.name.value.trim();
    const hasDescription = Boolean(subGroup.controls.description.value.trim());
    return nameEmpty && hasDescription && (subGroup.touched || subGroup.controls.description.dirty);
  }

  submit(): void {
    const rawValue = this.form.getRawValue();
    const missingSubcategoryName = rawValue.subcategories.some(
      sub => sub.isActive && !sub.name.trim() && Boolean(sub.description.trim())
    );

    const missingImage = !this.category && !rawValue.imageData.trim() && !rawValue.imageUrl.trim();
    if (missingImage) {
      this.imageError.set('Category image is required.');
    }

    if (this.form.invalid || missingSubcategoryName || missingImage || this.loading()) {
      this.form.markAllAsTouched();
      if (missingSubcategoryName) {
        this.subcategoriesExpanded.set(true);
        this.errorMessage.set('Please enter a subcategory name for each subcategory with a description.');
      }
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    const subcategories: SubcategoryRequest[] = rawValue.subcategories
      .filter(sub => sub.name.trim().length > 0)
      .map(sub => ({
        ...(sub.id.trim() ? { id: sub.id.trim() } : {}),
        name: sub.name.trim(),
        description: sub.description.trim() || null
      }));

    const data: CategoryRequest = {
      name: rawValue.name,
      description: rawValue.description.trim() || null,
      imageUrl: rawValue.imageUrl,
      imageData: rawValue.imageData,
      imageContentType: rawValue.imageContentType,
      ...(this.category ? { isActive: rawValue.isActive } : {}),
      subcategories
    };

    const request = this.category
      ? this.categoryApi.update(this.category.id, data)
      : this.categoryApi.create(data);

    request.subscribe({

      next: () => {
        this.loading.set(false);
        this.saved.emit();
        this.dialogRef?.close(true);
      },

      error: error => {
        this.loading.set(false);
        this.errorMessage.set(
          error.message || 'Unable to save category'
        );
      }
    });
  }

  cancel(): void {
    this.cancelled.emit();
    this.dialogRef?.close(false);
  }
}
