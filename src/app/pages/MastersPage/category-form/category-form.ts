
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  inject
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  Category,
  CategoryRequest
} from '../../../models/category.model';

import {
  CATEGORY_API
} from '../../../services/category-api';

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './category-form.html',
  styleUrl: './category-form.css'
})
export class CategoryForm implements OnChanges {

  @Input() category: Category | null = null;

  @Output() saved = new EventEmitter<void>();

  @Output() cancelled = new EventEmitter<void>();

  private fb = inject(FormBuilder);

  private categoryApi = inject(CATEGORY_API);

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
  }
}
