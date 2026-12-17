import {
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Category } from '../../../models/category.model';
import { CATEGORY_API } from '../../../services/category-api';
import { CategoryForm } from '../category-form/category-form';
import { SubcategoryList } from '../subcategory-list/subcategory-list';

@Component({
  selector: 'app-confirm-delete-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title class="font-serif">Delete Category</h2>
    <mat-dialog-content>
      <p class="text-sm">
        Are you sure you want to delete <strong>"{{ data.name }}"</strong>?
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button class="cancel-delete-button" type="button" [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button class="confirm-delete-button" type="button" [mat-dialog-close]="true">Delete</button>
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
export class ConfirmCategoryDeleteDialog {
  readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
}

@Component({
  selector: 'app-category-list',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTableModule,
    MatTooltipModule
  ],
  templateUrl: './category-list.html',
  styleUrl: './category-list.css'
})
export class CategoryList implements OnInit {

  private categoryApi = inject(CATEGORY_API);

  private dialog = inject(MatDialog);

  private snackBar = inject(MatSnackBar);

  readonly displayedColumns: string[] = [
    'image',
    'name',
    'status',
    'actions'
  ];

  categories = signal<Category[]>([]);

  searchTerm = signal('');

  filteredCategories = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    if (!search) {
      return this.categories();
    }

    return this.categories().filter(category =>
      category.name.toLowerCase().includes(search) ||
      category.description?.toLowerCase().includes(search)
    );
  });

  loading = signal(false);

  activatingCategoryId = signal<string | null>(null);

  errorMessage = signal('');

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {

    this.loading.set(true);
    this.errorMessage.set('');

    this.categoryApi.getAll({ activeOnly: false }).subscribe({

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
    this.openCategoryDialog(null);
  }

  setSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  openSubcategoryList(): void {
    const dialogRef = this.dialog.open(SubcategoryList, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh'
    });

    dialogRef.afterClosed().subscribe(() => this.loadCategories());
  }

  editCategory(category: Category): void {
    if (!category.isActive) {
      return;
    }

    this.openCategoryDialog(category);
  }

  activateCategory(category: Category): void {
    if (category.isActive || this.activatingCategoryId()) {
      return;
    }

    this.activatingCategoryId.set(category.id);
    this.categoryApi.update(category.id, { ...category, isActive: true }).subscribe({
      next: () => {
        this.activatingCategoryId.set(null);
        this.loadCategories();
        this.snackBar.open(
          `Category "${category.name}" activated.`,
          'Dismiss',
          { duration: 3000 }
        );
      },
      error: error => {
        this.activatingCategoryId.set(null);
        this.errorMessage.set(error.message);
      }
    });
  }

  private openCategoryDialog(category: Category | null): void {
    const dialogRef = this.dialog.open(CategoryForm, {
      width: '660px',
      maxWidth: '95vw',
      disableClose: true,
      data: { category }
    });

    dialogRef.afterClosed().subscribe(saved => {
      if (saved) {
        this.loadCategories();
        this.snackBar.open(
          category ? 'Category updated successfully.' : 'Category created successfully.',
          'Dismiss',
          { duration: 3000 }
        );
      }
    });
  }

  deleteCategory(category: Category): void {
    if (!category.isActive) {
      return;
    }

    const dialogRef = this.dialog.open(ConfirmCategoryDeleteDialog, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: 'dialog',
      data: { name: category.name }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (!confirmed) return;

      const request = {
        name: category.name,
        description: category.description,
        imageUrl: category.imageUrl,
        imageData: category.imageData,
        imageContentType: category.imageContentType,
        isActive: false,
        createdBy: category.createdBy,
        createdAt: category.createdAt,
        subcategories: category.subcategories?.map(sub => ({
          id: sub.id,
          name: sub.name,
          description: sub.description,
          isActive: sub.isActive
        }))
      };

      this.categoryApi.update(category.id, request).subscribe({

        next: () => {
          this.loadCategories();
          this.snackBar.open(
            `Category "${category.name}" deleted.`,
            'Dismiss',
            { duration: 3000 }
          );
        },

        error: error => {
          this.errorMessage.set(error.message);
        }
      });
    });
  }

  trackById(_index: number, category: Category): string {
    return category.id;
  }
}
