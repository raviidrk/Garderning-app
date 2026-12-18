import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
  ProductApiItem,
  ProductApiService,
  ProductApiStatus
} from '../../../services/product-api.service';

export type ProductStatus = ProductApiStatus;
export type ProductListItem = ProductApiItem;

@Component({
  selector: 'app-confirm-product-delete-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title class="font-serif">Delete Product</h2>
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
export class ConfirmProductDeleteDialog {
  readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTableModule,
    MatTooltipModule
  ],
  templateUrl: './product-list.html',
  styleUrl: './product-list.css'
})
export class ProductList implements OnInit {
  private readonly productApi = inject(ProductApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly displayedColumns: string[] = [
    'image',
    'name',
    'category',
    'subCategory',
    'status',
    'variantCount',
    'actions'
  ];

  readonly statusOptions: ProductStatus[] = ['Active', 'Draft', 'Archived'];
  readonly dataSource = new MatTableDataSource<ProductListItem>([]);
  readonly paginator = viewChild(MatPaginator);

  readonly products = signal<ProductListItem[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal('');
  readonly selectedSubcategory = signal('');
  readonly selectedStatus = signal('');

  constructor() {
    effect(() => {
      this.dataSource.data = this.filteredProducts();
    });

    effect(() => {
      const paginator = this.paginator();
      if (paginator) {
        this.dataSource.paginator = paginator;
      }
    });
  }

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.productApi.getAll(false).subscribe({
      next: items => {
        this.products.set(items);
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(error.message);
        this.loading.set(false);
      }
    });
  }

  readonly categoryOptions = computed(() =>
    Array.from(new Set(this.products().map(product => product.category).filter(Boolean)))
  );

  readonly subcategoryOptions = computed(() => {
    const category = this.selectedCategory();
    const scopedProducts = category
      ? this.products().filter(product => product.category === category)
      : this.products();

    return Array.from(new Set(scopedProducts.map(product => product.subCategory).filter(Boolean)));
  });

  readonly filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();
    const subcategory = this.selectedSubcategory();
    const status = this.selectedStatus();

    return this.products().filter(product => {
      if (category && product.category !== category) {
        return false;
      }
      if (subcategory && product.subCategory !== subcategory) {
        return false;
      }
      if (status && product.status !== status) {
        return false;
      }
      if (!search) {
        return true;
      }

      return (
        product.name.toLowerCase().includes(search) ||
        product.category.toLowerCase().includes(search) ||
        product.subCategory.toLowerCase().includes(search)
      );
    });
  });

  readonly hasActiveFilters = computed(() =>
    Boolean(
      this.searchTerm().trim() ||
      this.selectedCategory() ||
      this.selectedSubcategory() ||
      this.selectedStatus()
    )
  );

  setSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.dataSource.paginator?.firstPage();
  }

  setCategory(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedCategory.set(value);
    if (this.selectedSubcategory() && !this.subcategoryOptions().includes(this.selectedSubcategory())) {
      this.selectedSubcategory.set('');
    }
    this.dataSource.paginator?.firstPage();
  }

  setSubcategory(event: Event): void {
    this.selectedSubcategory.set((event.target as HTMLSelectElement).value);
    this.dataSource.paginator?.firstPage();
  }

  setStatus(event: Event): void {
    this.selectedStatus.set((event.target as HTMLSelectElement).value);
    this.dataSource.paginator?.firstPage();
  }

  addProduct(): void {
    this.snackBar.open('Product creation form will open here.', 'Dismiss', {
      duration: 2500
    });
  }

  viewProduct(product: ProductListItem): void {
    this.snackBar.open(
      `${product.name} (${product.variantCount} variants • ${product.status})`,
      'Dismiss',
      { duration: 2500 }
    );
  }

  editProduct(product: ProductListItem): void {
    this.snackBar.open(`Editing "${product.name}".`, 'Dismiss', {
      duration: 2500
    });
  }

  deleteProduct(product: ProductListItem): void {
    const dialogRef = this.dialog.open(ConfirmProductDeleteDialog, {
      width: '400px',
      maxWidth: '95vw',
      autoFocus: 'dialog',
      data: { name: product.name }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (!confirmed) {
        return;
      }

      this.products.update(items => items.filter(item => item.id !== product.id));
      this.snackBar.open(`Product "${product.name}" deleted.`, 'Dismiss', {
        duration: 3000
      });
    });
  }

  trackById(_index: number, product: ProductListItem): string {
    return product.id;
  }
}
