import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';

import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatIconModule],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css'
})
export class AdminLogin {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly rememberedEmail = this.authService.getRememberedEmail();

  readonly showPassword = signal(false);
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly infoMessage = signal<string | null>(null);
  readonly showForgotInfo = signal(false);

  readonly features = [
    {
      icon: 'inventory_2',
      title: 'Product Management',
      description: 'Manage your catalog'
    },
    {
      icon: 'shopping_cart',
      title: 'Order Management',
      description: 'Track and fulfill orders'
    },
    {
      icon: 'bar_chart',
      title: 'Analytics & Reports',
      description: 'Grow with insights'
    }
  ] as const;

  readonly loginForm = this.fb.nonNullable.group({
    email: [this.rememberedEmail, [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rememberMe: [Boolean(this.rememberedEmail)]
  });

  constructor() {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'expired') {
      this.infoMessage.set('Your session expired. Please sign in again to continue.');
    } else if (reason === 'forbidden') {
      this.errorMessage.set('Administrator access is required to view that page.');
    }
  }

  get emailControl() {
    return this.loginForm.controls.email;
  }

  get passwordControl() {
    return this.loginForm.controls.password;
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(visible => !visible);
  }

  toggleForgotPassword(event: Event): void {
    event.preventDefault();
    this.showForgotInfo.update(open => !open);
  }

  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.errorMessage.set(null);
    this.infoMessage.set(null);
    this.showForgotInfo.set(false);

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { email, password, rememberMe } = this.loginForm.getRawValue();
    this.isSubmitting.set(true);

    this.authService
      .login({ email, password })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.authService.setRememberedEmail(rememberMe ? email : null);
          const returnUrl = this.sanitizeReturnUrl(
            this.route.snapshot.queryParamMap.get('returnUrl')
          );
          void this.router.navigateByUrl(returnUrl);
        },
        error: err => {
          const message =
            err instanceof Error ? err.message : 'Unable to sign in. Please try again.';
          this.errorMessage.set(message);
        }
      });
  }

  private sanitizeReturnUrl(raw: string | null): string {
    if (!raw || !raw.startsWith('/admin') || raw.startsWith('/admin/login')) {
      return '/admin';
    }
    return raw;
  }
}
