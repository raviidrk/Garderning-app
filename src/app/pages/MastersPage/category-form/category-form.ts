
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  inject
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

  private dialogRef = inject(MatDialogRef<CategoryForm, boolean>, { optional: true });

  private dialogData = inject<CategoryFormDialogData | null>(MAT_DIALOG_DATA, { optional: true });

  loading = false;

  errorMessage = '';

  form = this.fb.nonNullable.group({

    name: ['', [
      Validators.required,
      Validators.maxLength(100)
    ]],

    tamilName: ['', Validators.maxLength(100)],

    description: ['', Validators.maxLength(500)],

    imageUrl: [''],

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

      this.form.patchValue({
        name: this.category.name,
        tamilName: this.category.tamilName ?? '',
        description: this.category.description ?? '',
        imageUrl: this.category.imageUrl ?? '',
        isActive: this.category.isActive
      });

    } else {

      this.form.reset({
        name: '',
        tamilName: '',
        description: '',
        imageUrl: '',
        isActive: true
      });
    }

    this.errorMessage = '';
  }

  submit(): void {

    if (this.form.invalid || this.loading) {

      this.form.markAllAsTouched();

      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const data: CategoryRequest = this.form.getRawValue();

    const request = this.category
      ? this.categoryApi.update(this.category.id, data)
      : this.categoryApi.create(data);

    request.subscribe({

      next: () => {
        this.loading = false;
        this.saved.emit();
        this.dialogRef?.close(true);
      },

      error: error => {
        this.loading = false;
        this.errorMessage =
          error.message || 'Unable to save category';
      }
    });
  }

  cancel(): void {
    this.cancelled.emit();
    this.dialogRef?.close(false);
  }
}
