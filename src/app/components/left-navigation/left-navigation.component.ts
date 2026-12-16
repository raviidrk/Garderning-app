import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-left-navigation',
  standalone: true,
  imports: [MatIconModule, RouterLink, RouterLinkActive],
  host: {
    '[class.mobile-open]': 'isOpen()'
  },
  templateUrl: './left-navigation.component.html',
  styleUrl: './left-navigation.component.css'
})
export class LeftNavigationComponent {
  readonly isOpen = signal(false);
  readonly isCollapsed = signal(false);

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