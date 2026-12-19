import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';

import { Category, Subcategory } from '../../../models/category.model';
import { CATEGORY_API } from '../../../services/category-api';
import { CategoryForm } from '../category-form/category-form';

interface SubcategoryRow {
  id?: string;
  name: string;
  description?: string;
  isActive: boolean;
  category: Category;
}

@Component({
  selector: 'app-confirm-delete-subcategory-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Delete Subcategory</h2>
    <mat-dialog-content>
      Are you sure you want to delete <strong>"{{ data.name }}"</strong>?
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button class="cancel-delete-button" type="button" [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button class="confirm-delete-button" color="warn" type="button" [mat-dialog-close]="true">Delete</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .mat-mdc-outlined-button.cancel-delete-button {
      color: #008000;
      background-color: #c5e6ca;
      border: #c5e6ca;
    }
    .mat-mdc-outlined-button.cancel-delete-button:hover {
      transform: translateY(-1px);
      background: #1b4332;
      color: #fff;
    }
    .mat-mdc-unelevated-button.confirm-delete-button {
      background-color: #2d6a4f;
      color: #fff;
    }
    .mat-mdc-unelevated-button.confirm-delete-button:hover {
      transform: translateY(-1px);
      background: #1b4332;
      color: #fff;
    }
  `]
})
export class ConfirmSubcategoryDeleteDialog {
  readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
}

@Component({
  selector: 'app-subcategory-list',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './subcategory-list.html',
  styleUrl: './subcategory-list.css'
})
export class SubcategoryList implements OnInit {
  private readonly categoryApi = inject(CATEGORY_API);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialogRef = inject(MatDialogRef<SubcategoryList>);

  readonly pageSize = 6;
  readonly categories = signal<Category[]>([]);
  readonly subcategories = signal<Subcategory[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly searchTerm = signal('');
  readonly selectedCategoryId = signal('');
  readonly pageIndex = signal(0);
  readonly deletingId = signal<string | null>(null);
  readonly activatingId = signal<string | null>(null);

  readonly categoryOptions = computed(() =>
    this.categories().map(category => ({ id: category.id, name: category.name }))
  );

  readonly filteredRows = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const categoryId = this.selectedCategoryId();
    const categoryMap = new Map(this.categories().map(category => [category.id, category]));

    return this.subcategories()
      .map((subcategory): SubcategoryRow | null => {
        const category = subcategory.categoryId ? categoryMap.get(subcategory.categoryId) : undefined;
        if (!category) {
          return null;
        }
        return {
          id: subcategory.id,
          name: subcategory.name,
          description: subcategory.description,
          isActive: subcategory.isActive,
          category
        };
      })
      .filter((row): row is SubcategoryRow => row !== null)
      .filter(row => !categoryId || row.category.id === categoryId)
      .filter(row =>
        !search ||
        row.name.toLowerCase().includes(search) ||
        row.category.name.toLowerCase().includes(search)
      );
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredRows().length / this.pageSize))
  );

  readonly visibleRows = computed(() => {
    const start = this.pageIndex() * this.pageSize;
    return this.filteredRows().slice(start, start + this.pageSize);
  });

  readonly firstVisible = computed(() =>
    this.filteredRows().length ? this.pageIndex() * this.pageSize + 1 : 0
  );

  readonly lastVisible = computed(() =>
    Math.min((this.pageIndex() + 1) * this.pageSize, this.filteredRows().length)
  );

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    forkJoin({
      categories: this.categoryApi.getAll({ activeOnly: true }),
      subcategories: this.categoryApi.getSubcategories({ activeOnly: false })
    }).subscribe({
      next: ({ categories, subcategories }) => {
        this.categories.set(categories);
        this.subcategories.set(subcategories);
        this.pageIndex.set(Math.min(this.pageIndex(), this.totalPages() - 1));
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(error.message || 'Unable to load subcategories.');
        this.loading.set(false);
      }
    });
  }

  setSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.pageIndex.set(0);
  }

  setCategory(event: Event): void {
    this.selectedCategoryId.set((event.target as HTMLSelectElement).value);
    this.pageIndex.set(0);
  }

  changePage(offset: number): void {
    this.pageIndex.update(index => Math.max(0, Math.min(index + offset, this.totalPages() - 1)));
  }

  editCategory(row: SubcategoryRow): void {
    if (!row.isActive) {
      return;
    }

    this.errorMessage.set('');
    this.categoryApi.getById(row.category.id, true).subscribe({
      next: category => {
        const dialogRef = this.dialog.open(CategoryForm, {
          width: '660px',
          maxWidth: '95vw',
          maxHeight: '90vh',
          disableClose: true,
          data: { category }
        });

        dialogRef.afterClosed().subscribe(saved => {
          if (saved) {
            this.loadCategories();
            this.snackBar.open('Category updated successfully.', 'Dismiss', { duration: 3000 });
          }
        });
      },
      error: error => {
        this.errorMessage.set(error.message || 'Unable to load category details.');
      }
    });
  }

  deleteSubcategory(row: SubcategoryRow): void {
    const subcategoryId = row.id;
    if (!subcategoryId || this.deletingId() || this.activatingId()) {
      return;
    }

    const confirmRef = this.dialog.open(ConfirmSubcategoryDeleteDialog, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: 'dialog',
      data: { name: row.name }
    });

    confirmRef.afterClosed().subscribe(confirmed => {
      if (!confirmed) {
        return;
      }

      this.deletingId.set(subcategoryId);
      this.categoryApi.deleteSubcategory(subcategoryId).subscribe({
        next: () => {
          this.deletingId.set(null);
          this.loadCategories();
          this.snackBar.open(`Subcategory "${row.name}" deleted.`, 'Dismiss', { duration: 3000 });
        },
        error: error => {
          this.deletingId.set(null);
          this.errorMessage.set(error.message || 'Unable to delete subcategory.');
        }
      });
    });
  }

  activateSubcategory(row: SubcategoryRow): void {
    const subcategoryId = row.id;
    if (!subcategoryId || row.isActive || this.deletingId() || this.activatingId()) {
      return;
    }

    this.activatingId.set(subcategoryId);
    this.categoryApi.updateSubcategory(subcategoryId, { isActive: true }).subscribe({
      next: () => {
        this.activatingId.set(null);
        this.loadCategories();
        this.snackBar.open(`Subcategory "${row.name}" activated.`, 'Dismiss', { duration: 3000 });
      },
      error: error => {
        this.activatingId.set(null);
        this.errorMessage.set(error.message || 'Unable to activate subcategory.');
      }
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  trackById(_index: number, row: SubcategoryRow): string {
    return row.id ?? `${row.category.id}-${row.name}`;
  }
}
