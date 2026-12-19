import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

interface AdminNavItem {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
}

@Component({
  selector: 'app-left-navigation',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule, RouterLink, RouterLinkActive],
  host: {
    '[class.mobile-open]': 'isOpen()',
    '[class.collapsed]': 'isCollapsed()'
  },
  templateUrl: './left-navigation.component.html',
  styleUrl: './left-navigation.component.css'
})
export class LeftNavigationComponent {
  readonly isOpen = signal(false);
  readonly isCollapsed = signal(false);

  readonly navItems: readonly AdminNavItem[] = [
    { label: 'Dashboard', route: '/admin', icon: 'dashboard', exact: true },
    { label: 'Categories', route: '/admin/categories', icon: 'grid_view' },
    { label: 'Products', route: '/admin/products', icon: 'inventory_2' }
  ];

  toggle(): void {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches) {
      this.isCollapsed.set(false);
      this.isOpen.update(open => !open);
      return;
    }

    this.isCollapsed.update(collapsed => !collapsed);
  }

  close(): void {
    this.isOpen.set(false);
  }
}
