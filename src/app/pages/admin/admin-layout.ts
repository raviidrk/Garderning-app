import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { LeftNavigationComponent } from '../../components/left-navigation/left-navigation.component';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [LeftNavigationComponent, MatIconModule, RouterLink, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
  private readonly router = inject(Router);

  readonly profileOpen = signal(false);
  readonly notificationsOpen = signal(false);

  signOut(): void {
    this.profileOpen.set(false);
    this.router.navigateByUrl('/');
  }
}
