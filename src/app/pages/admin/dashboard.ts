import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [MatIconModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class AdminDashboard {
  private readonly productService = inject(ProductService);
  readonly products = this.productService.products;
  readonly inStockCount = computed(() => this.products().filter(product => product.inStock).length);
  readonly lowStockCount = computed(() =>
    this.products().filter(product => product.inStock && product.stockCount <= 10).length
  );
  readonly totalUnits = computed(() =>
    this.products().reduce((total, product) => total + product.stockCount, 0)
  );
  readonly averageRating = computed(() => {
    const products = this.products();
    if (products.length === 0) return '—';
    return (products.reduce((total, product) => total + product.rating, 0) / products.length).toFixed(1);
  });
  readonly featuredProducts = computed(() => this.products().slice(0, 5));
}
