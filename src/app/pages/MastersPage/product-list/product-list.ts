import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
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

export type ProductStatus = 'Active' | 'Draft' | 'Archived';

export interface ProductListItem {
  id: string;
  name: string;
  category: string;
  subCategory: string;
  status: ProductStatus;
  variantCount: number;
}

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

const INITIAL_PRODUCTS: ProductListItem[] = [
  {
    id: 'PRD000001',
    name: 'Money Plant',
    category: 'Plants',
    subCategory: 'Indoor Plants',
    status: 'Active',
    variantCount: 3
  },
  {
    id: 'PRD000002',
    name: 'Rose Plant',
    category: 'Plants',
    subCategory: 'Flower Pots',
    status: 'Draft',
    variantCount: 4
  },
  {
    id: 'PRD000003',
    name: 'Garden Trowel',
    category: 'Garden Tools',
    subCategory: 'Hand Tools',
    status: 'Active',
    variantCount: 2
  },
  {
    id: 'PRD000004',
    name: 'Terracotta Pot',
    category: 'Pots & Planters',
    subCategory: 'Pots',
    status: 'Archived',
    variantCount: 5
  },
  {
    id: 'PRD000005',
    name: 'Tomato Seeds',
    category: 'Seeds & Bulbs',
    subCategory: 'Vegetable Seeds',
    status: 'Active',
    variantCount: 3
  },
  {
    id: 'PRD000006',
    name: 'Solar Lantern',
    category: 'Garden Decor',
    subCategory: 'Lighting',
    status: 'Draft',
    variantCount: 2
  }
];

@Component({
  selector: 'app-product-list',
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
  templateUrl: './product-list.html',
  styleUrl: './product-list.css'
})
export class ProductList {
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly displayedColumns: string[] = [
    'name',
    'category',
    'subCategory',
    'status',
    'variantCount',
    'actions'
  ];

  readonly statusOptions: ProductStatus[] = ['Active', 'Draft', 'Archived'];
  readonly pageSize = 6;

  readonly products = signal<ProductListItem[]>(INITIAL_PRODUCTS);
  readonly loading = signal(false);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategory = signal('');
  readonly selectedSubcategory = signal('');
  readonly selectedStatus = signal('');
  readonly pageIndex = signal(0);

  readonly categoryOptions = computed(() =>
    Array.from(new Set(this.products().map(product => product.category)))
  );

  readonly subcategoryOptions = computed(() => {
    const category = this.selectedCategory();
    const scopedProducts = category
      ? this.products().filter(product => product.category === category)
      : this.products();

    return Array.from(new Set(scopedProducts.map(product => product.subCategory)));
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

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredProducts().length / this.pageSize))
  );

  readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, index) => index + 1)
  );

  readonly visibleProducts = computed(() => {
    const start = this.pageIndex() * this.pageSize;
    return this.filteredProducts().slice(start, start + this.pageSize);
  });

  readonly firstVisible = computed(() =>
    this.filteredProducts().length ? this.pageIndex() * this.pageSize + 1 : 0
  );

  readonly lastVisible = computed(() =>
    Math.min((this.pageIndex() + 1) * this.pageSize, this.filteredProducts().length)
  );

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
    this.pageIndex.set(0);
  }

  setCategory(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedCategory.set(value);
    if (this.selectedSubcategory() && !this.subcategoryOptions().includes(this.selectedSubcategory())) {
      this.selectedSubcategory.set('');
    }
    this.pageIndex.set(0);
  }

  setSubcategory(event: Event): void {
    this.selectedSubcategory.set((event.target as HTMLSelectElement).value);
    this.pageIndex.set(0);
  }

  setStatus(event: Event): void {
    this.selectedStatus.set((event.target as HTMLSelectElement).value);
    this.pageIndex.set(0);
  }

  changePage(offset: number): void {
    this.goToPage(this.pageIndex() + offset);
  }

  goToPage(index: number): void {
    const clamped = Math.max(0, Math.min(index, this.totalPages() - 1));
    this.pageIndex.set(clamped);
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
      this.pageIndex.update(index => Math.min(index, this.totalPages() - 1));
      this.snackBar.open(`Product "${product.name}" deleted.`, 'Dismiss', {
        duration: 3000
      });
    });
  }

  trackById(_index: number, product: ProductListItem): string {
    return product.id;
  }
}
