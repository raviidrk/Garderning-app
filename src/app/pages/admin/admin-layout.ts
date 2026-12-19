import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { LeftNavigationComponent } from '../../components/left-navigation/left-navigation.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [LeftNavigationComponent, MatIconModule, RouterLink, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout {
  private readonly authService = inject(AuthService);

  readonly profileOpen = signal(false);
  readonly notificationsOpen = signal(false);
  readonly signingOut = signal(false);

  readonly userDisplayName = this.authService.userDisplayName;
  readonly userInitials = this.authService.userInitials;
  readonly userRoleLabel = this.authService.userRoleLabel;

  signOut(): void {
    if (this.signingOut()) {
      return;
    }
    this.signingOut.set(true);
    this.profileOpen.set(false);
    this.authService
      .logout()
      .pipe(finalize(() => this.signingOut.set(false)))
      .subscribe();
  }
}
