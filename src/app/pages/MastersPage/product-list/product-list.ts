import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import {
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
import { ProductForm, ProductFormResult } from '../product-form/product-form';

export type ProductStatus = ProductApiStatus;
export type ProductListItem = ProductApiItem;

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

    this.productApi.getAll(true).subscribe({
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
    const dialogRef = this.dialog.open<ProductForm, undefined, ProductFormResult | boolean>(
      ProductForm,
      {
        width: '1040px',
        maxWidth: '95vw',
        maxHeight: '92vh',
        disableClose: true
      }
    );

    dialogRef.afterClosed().subscribe(result => {
      if (!result) {
        return;
      }

      this.loadProducts();
      if (typeof result === 'object' && result.saved) {
        if (result.published) {
          this.snackBar.open(`Product "${result.name}" created and published.`, 'Dismiss', {
            duration: 3500
          });
        } else if (result.publishError) {
          this.snackBar.open(
            `Product "${result.name}" saved as Draft, but publishing failed: ${result.publishError}`,
            'Dismiss',
            { duration: 5000 }
          );
        } else {
          this.snackBar.open(`Product "${result.name}" saved as Draft.`, 'Dismiss', {
            duration: 3500
          });
        }
        return;
      }

      this.snackBar.open('Product created successfully.', 'Dismiss', {
        duration: 3000
      });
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
    const dialogRef = this.dialog.open<ProductForm, { productId: string }, ProductFormResult | boolean>(
      ProductForm,
      {
        width: '1040px',
        maxWidth: '95vw',
        maxHeight: '92vh',
        disableClose: true,
        data: { productId: product.id }
      }
    );

    dialogRef.afterClosed().subscribe(result => {
      if (!result) {
        return;
      }

      this.loadProducts();
      const name = typeof result === 'object' && result.name ? result.name : product.name;
      this.snackBar.open(`Product "${name}" updated successfully.`, 'Dismiss', {
        duration: 3000
      });
    });
  }

  trackById(_index: number, product: ProductListItem): string {
    return product.id;
  }
}
