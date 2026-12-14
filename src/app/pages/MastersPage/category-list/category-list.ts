import {
  Component,
  OnInit,
  HostListener,
  inject,
  signal,
  computed
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { Category } from '../../../models/category.model';

import { CATEGORY_API } from '../../../services/category-api';

import {
  CategoryForm
} from '../category-form/category-form';

@Component({
  selector: 'app-category-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    CategoryForm
  ],
  templateUrl: './category-list.html',
  styleUrl: './category-list.css'
})
export class CategoryList implements OnInit {

  private categoryApi = inject(CATEGORY_API);

  categories = signal<Category[]>([]);

  searchText = signal('');

  showForm = signal(false);

  selectedCategory = signal<Category | null>(null);

  loading = signal(false);

  errorMessage = signal('');

  // Filter categories based on search
  filteredCategories = computed(() => {

    const search = this.searchText().trim().toLowerCase();

    return this.categories().filter(category => {

      return (
        category.name.toLowerCase().includes(search) ||
        (category.tamilName ?? '').toLowerCase().includes(search)
      );
    });
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showForm()) {
      this.closeForm();
    }
  }

  loadCategories(): void {

    this.loading.set(true);
    this.errorMessage.set('');

    this.categoryApi.getAll().subscribe({

      next: data => {
        this.categories.set(data);
        this.loading.set(false);
      },

      error: error => {
        this.errorMessage.set(error.message);
        this.loading.set(false);
      }
    });
  }

  addCategory(): void {

    this.selectedCategory.set(null);

    this.showForm.set(true);
  }

  editCategory(category: Category): void {

    this.selectedCategory.set(category);

    this.showForm.set(true);
  }

  closeForm(): void {

    this.showForm.set(false);

    this.selectedCategory.set(null);
  }

  onSaved(): void {

    this.closeForm();

    this.loadCategories();
  }

  toggleStatus(category: Category): void {

    const request = {
      name: category.name,
      tamilName: category.tamilName,
      description: category.description,
      imageUrl: category.imageUrl,
      isActive: !category.isActive
    };

    this.categoryApi.update(category.id, request).subscribe({

      next: () => this.loadCategories(),

      error: error => {
        this.errorMessage.set(error.message);
      }
    });
  }

  deleteCategory(category: Category): void {

    if (category.productCount > 0) {

      this.errorMessage.set(
        'This category contains products and cannot be deleted.'
      );

      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    this.categoryApi.delete(category.id).subscribe({

      next: () => this.loadCategories(),

      error: error => {
        this.errorMessage.set(error.message);
      }
    });
  }

  trackById(index: number, category: Category): string {
    return category.id;
  }
}
