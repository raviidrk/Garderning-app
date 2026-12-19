import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { filter, finalize, map, startWith } from 'rxjs';
import { LeftNavigationComponent } from '../../components/left-navigation/left-navigation.component';
import { AuthService } from '../../services/auth.service';

const SECTION_LABELS: Readonly<Record<string, string>> = {
  '': 'Dashboard',
  categories: 'Categories',
  products: 'Products'
};

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [LeftNavigationComponent, MatIconModule, RouterLink, RouterOutlet],
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closePopovers()'
  },
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly hostRef = inject(ElementRef<HTMLElement>);

  readonly profileOpen = signal(false);
  readonly notificationsOpen = signal(false);
  readonly signingOut = signal(false);

  readonly userDisplayName = this.authService.userDisplayName;
  readonly userInitials = this.authService.userInitials;
  readonly userRoleLabel = this.authService.userRoleLabel;

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects),
      startWith(this.router.url)
    ),
    { initialValue: this.router.url }
  );

  readonly currentSectionLabel = computed(() => {
    const cleanPath = this.currentUrl().split('?')[0].split('#')[0];
    const segments = cleanPath.replace(/^\/admin\/?/, '').split('/').filter(Boolean);
    const key = segments[0] ?? '';

    if (key in SECTION_LABELS) {
      return SECTION_LABELS[key];
    }

    return key
      .split('-')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  });

  toggleNotifications(): void {
    this.notificationsOpen.update(open => !open);
    this.profileOpen.set(false);
  }

  toggleProfile(): void {
    this.profileOpen.update(open => !open);
    this.notificationsOpen.set(false);
  }

  closePopovers(): void {
    this.profileOpen.set(false);
    this.notificationsOpen.set(false);
  }

  onDocumentClick(event: MouseEvent): void {
    if (!this.profileOpen() && !this.notificationsOpen()) {
      return;
    }

    const target = event.target as Node | null;
    const actionsEl = this.hostRef.nativeElement.querySelector('.topbar-actions');
    if (target && actionsEl && !actionsEl.contains(target)) {
      this.closePopovers();
    }
  }

  signOut(): void {
    if (this.signingOut()) {
      return;
    }
    this.signingOut.set(true);
    this.closePopovers();
    this.authService
      .logout()
      .pipe(finalize(() => this.signingOut.set(false)))
      .subscribe();
  }
}
