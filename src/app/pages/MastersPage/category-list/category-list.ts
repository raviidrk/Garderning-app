import {
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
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
      <button mat-stroked-button type="button" [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button color="warn" type="button" [mat-dialog-close]="true">Delete</button>
    </mat-dialog-actions>
  `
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
    MatChipsModule,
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
    'tamilName',
    'slug',
    'productCount',
    'status',
    'actions'
  ];

  categories = signal<Category[]>([]);

  loading = signal(false);

  errorMessage = signal('');

  ngOnInit(): void {
    this.loadCategories();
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
    this.openCategoryDialog(null);
  }

  editCategory(category: Category): void {
    this.openCategoryDialog(category);
  }

  private openCategoryDialog(category: Category | null): void {
    const dialogRef = this.dialog.open(CategoryForm, {
      width: '580px',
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

  toggleStatus(category: Category): void {

    const request = {
      name: category.name,
      tamilName: category.tamilName,
      description: category.description,
      imageUrl: category.imageUrl,
      isActive: !category.isActive
    };

    this.categoryApi.update(category.id, request).subscribe({

      next: () => {
        this.loadCategories();
        this.snackBar.open(
          `Category "${category.name}" ${request.isActive ? 'activated' : 'deactivated'}.`,
          'Dismiss',
          { duration: 3000 }
        );
      },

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

    const dialogRef = this.dialog.open(ConfirmCategoryDeleteDialog, {
      width: '400px',
      maxWidth: '95vw',
      data: { name: category.name }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (!confirmed) return;

      this.categoryApi.delete(category.id).subscribe({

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
