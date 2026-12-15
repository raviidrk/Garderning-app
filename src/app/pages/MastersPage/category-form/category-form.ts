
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
  FormBuilder,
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
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import {
  Category,
  CategoryRequest
} from '../../../models/category.model';

import {
  CATEGORY_API
} from '../../../services/category-api';

export interface CategoryFormDialogData {
  category?: Category | null;
}

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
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

  form = this.fb.nonNullable.group({

    name: ['', [
      Validators.required,
      Validators.maxLength(100)
    ]],

    description: ['', Validators.maxLength(500)],

    imageUrl: [''],

    imageData: [''],

    imageContentType: [''],

    isActive: [true]
  });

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

      this.form.reset({
        name: '',
        description: '',
        imageUrl: '',
        imageData: '',
        imageContentType: '',
        isActive: true
      });
      this.imagePreviewUrl.set('');
    }

    if (this.imageFileInput) {
      this.imageFileInput.nativeElement.value = '';
    }
    this.imageError.set('');
    this.errorMessage.set('');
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

  submit(): void {

    if (this.form.invalid || this.loading()) {

      this.form.markAllAsTouched();

      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    const rawValue = this.form.getRawValue();
    const data: CategoryRequest = {
      ...rawValue,
      createdBy: this.category?.createdBy,
      createdAt: this.category?.createdAt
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
