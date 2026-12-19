import { Routes } from '@angular/router';

import { adminAuthGuard, adminLoginGuard } from './guards/admin-auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent),
    title: 'Babu Organic Garden | A Farm Sustainability'
  },
  {
    path: 'shop',
    loadComponent: () => import('./pages/shop/shop.component').then(m => m.ShopComponent),
    title: 'Shop Plants & Supplies | Babu Organic Garden'
  },
  {
    path: 'orders',
    loadComponent: () => import('./pages/orders/orders.component').then(m => m.OrdersComponent),
    title: 'Track Your Live Plant Order | Babu Organic Garden'
  },
  {
    path: 'about',
    loadComponent: () => import('./pages/about/about.component').then(m => m.AboutComponent),
    title: 'About Us & Policies | Babu Organic Garden'
  },
  {
    path: 'contact',
    loadComponent: () => import('./pages/contact/contact.component').then(m => m.ContactComponent),
    title: 'Contact Us | Babu Organic Garden'
  },
  {
    path: 'admin/login',
    canActivate: [adminLoginGuard],
    loadComponent: () => import('./pages/admin/login/admin-login').then(m => m.AdminLogin),
    title: 'Admin Login | Babu Organic Garden'
  },
  {
    path: 'admin',
    canActivate: [adminAuthGuard],
    canActivateChild: [adminAuthGuard],
    loadComponent: () => import('./pages/admin/admin-layout').then(m => m.AdminLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/admin/dashboard').then(m => m.AdminDashboard),
        title: 'Dashboard | Babu Organic Garden'
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./pages/MastersPage/category-list/category-list').then(m => m.CategoryList),
        title: 'Categories | Babu Organic Garden'
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./pages/MastersPage/product-list/product-list').then(m => m.ProductList),
        title: 'Products | Babu Organic Garden'
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
