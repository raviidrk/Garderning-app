import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError
} from 'rxjs';

import {
  AccessTokenResponse,
  AdminSessionStatus,
  LoginRequest,
  UserProfile
} from '../models/auth.model';

export const API_BASE_URL = 'http://192.168.1.6:8000/api/v1.0';

const REMEMBERED_EMAIL_KEY = 'bog_admin_remembered_email';
const EXPIRY_BUFFER_MS = 30_000;
const MIN_REFRESH_DELAY_MS = 5_000;
const ADMIN_ROLES = new Set(['admin', 'super_admin', 'superadmin', 'administrator']);

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly authUrl = `${API_BASE_URL}/auth`;
  private readonly usersUrl = `${API_BASE_URL}/users`;

  private readonly accessTokenState = signal<string | null>(null);
  private tokenExpiresAt = 0;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshInFlight$: Observable<string> | null = null;

  readonly currentUser = signal<UserProfile | null>(null);
  readonly isAuthenticated = computed(() => Boolean(this.accessTokenState()));
  readonly isAdmin = computed(() => this.hasAdminRole(this.currentUser()));

  readonly userDisplayName = computed(() => {
    const user = this.currentUser();
    if (!user) {
      return 'Administrator';
    }
    const fullName = [user.first_name, user.last_name]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(' ')
      .trim();
    return fullName || user.email || 'Administrator';
  });

  readonly userInitials = computed(() => {
    const user = this.currentUser();
    if (!user) {
      return 'AD';
    }
    const first = user.first_name?.trim().charAt(0) ?? '';
    const last = user.last_name?.trim().charAt(0) ?? '';
    const combined = `${first}${last}`.toUpperCase();
    if (combined) {
      return combined;
    }
    const emailInitial = user.email?.trim().charAt(0).toUpperCase();
    return emailInitial || 'AD';
  });

  readonly userRoleLabel = computed(() => {
    const roles = this.currentUser()?.roles ?? [];
    const primary = roles.find(role => ADMIN_ROLES.has(role.trim().toLowerCase())) ?? roles[0];
    if (!primary) {
      return 'Administrator';
    }
    return primary
      .trim()
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, char => char.toUpperCase());
  });

  isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  getAccessToken(): string | null {
    return this.accessTokenState();
  }

  hasValidAccessToken(): boolean {
    const token = this.accessTokenState();
    if (!token) {
      return false;
    }
    return Date.now() < this.tokenExpiresAt - EXPIRY_BUFFER_MS;
  }

  isTokenExpired(): boolean {
    if (!this.accessTokenState()) {
      return true;
    }
    return !this.hasValidAccessToken();
  }

  hasAdminRole(user: UserProfile | null): boolean {
    if (!user || !user.is_active || !Array.isArray(user.roles)) {
      return false;
    }
    return user.roles.some(role => ADMIN_ROLES.has(role.trim().toLowerCase()));
  }

  login(credentials: LoginRequest): Observable<UserProfile> {
    return this.http
      .post<AccessTokenResponse>(
        `${this.authUrl}/login`,
        {
          email: credentials.email.trim(),
          password: credentials.password
        },
        { withCredentials: true }
      )
      .pipe(
        tap(response => this.setSession(response)),
        switchMap(() => this.fetchCurrentUser()),
        switchMap(user => {
          if (!user.is_active) {
            return this.revokeAndClear().pipe(
              switchMap(() =>
                throwError(() => new Error('Your account is inactive. Please contact support.'))
              )
            );
          }
          if (!this.hasAdminRole(user)) {
            return this.revokeAndClear().pipe(
              switchMap(() =>
                throwError(() => new Error('This account does not have administrator access.'))
              )
            );
          }
          return of(user);
        }),
        catchError(err => {
          this.clearSession();
          return throwError(() => new Error(this.formatAuthError(err)));
        })
      );
  }

  refreshToken(): Observable<string> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    this.refreshInFlight$ = this.http
      .post<AccessTokenResponse>(`${this.authUrl}/refresh`, {}, { withCredentials: true })
      .pipe(
        tap(response => this.setSession(response)),
        map(response => response.access_token),
        catchError(err => {
          this.clearSession();
          return throwError(() => err);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  fetchCurrentUser(): Observable<UserProfile> {
    return this.http
      .get<UserProfile>(`${this.usersUrl}/me`, { withCredentials: true })
      .pipe(tap(user => this.currentUser.set(user)));
  }

  ensureAdminSession(): Observable<AdminSessionStatus> {
    if (!this.isBrowser()) {
      return of('unauthenticated');
    }

    const tokenReady$ = this.hasValidAccessToken()
      ? of(this.accessTokenState()!)
      : this.refreshToken();

    return tokenReady$.pipe(
      switchMap(() => {
        const existingUser = this.currentUser();
        return existingUser ? of(existingUser) : this.fetchCurrentUser();
      }),
      map(user => (this.hasAdminRole(user) ? 'authorized' : 'forbidden')),
      catchError(err => {
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        if (status === 403) {
          this.clearSession();
          return of<AdminSessionStatus>('forbidden');
        }
        this.clearSession();
        return of<AdminSessionStatus>('unauthenticated');
      })
    );
  }

  logout(): Observable<void> {
    return this.revokeAndClear().pipe(
      tap(() => {
        void this.router.navigateByUrl('/admin/login');
      })
    );
  }

  clearSession(): void {
    this.clearRefreshTimer();
    this.accessTokenState.set(null);
    this.tokenExpiresAt = 0;
    this.currentUser.set(null);
  }

  redirectToLogin(reason?: 'expired' | 'forbidden', returnUrl?: string): void {
    if (!this.isBrowser()) {
      return;
    }

    const currentPath = this.router.url.split('?')[0];
    if (currentPath === '/admin/login') {
      return;
    }

    const queryParams: Record<string, string> = {};
    if (reason) {
      queryParams['reason'] = reason;
    }
    const target = returnUrl ?? (currentPath.startsWith('/admin') ? this.router.url : undefined);
    if (target && target !== '/admin/login') {
      queryParams['returnUrl'] = target;
    }

    void this.router.navigate(['/admin/login'], { queryParams });
  }

  getRememberedEmail(): string {
    if (!this.isBrowser()) {
      return '';
    }
    try {
      return localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  }

  setRememberedEmail(email: string | null): void {
    if (!this.isBrowser()) {
      return;
    }
    try {
      if (email?.trim()) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch {
      // Ignore storage access errors (e.g., private browsing restrictions).
    }
  }

  private setSession(response: AccessTokenResponse): void {
    const expiresInSeconds = Math.max(Number(response.expires_in) || 0, 0);
    this.accessTokenState.set(response.access_token);
    this.tokenExpiresAt = Date.now() + expiresInSeconds * 1000;
    this.scheduleProactiveRefresh(expiresInSeconds);
  }

  private scheduleProactiveRefresh(expiresInSeconds: number): void {
    this.clearRefreshTimer();
    if (!this.isBrowser() || expiresInSeconds <= 0) {
      return;
    }

    const expiresInMs = expiresInSeconds * 1000;
    const delayMs =
      expiresInMs > EXPIRY_BUFFER_MS + MIN_REFRESH_DELAY_MS
        ? expiresInMs - EXPIRY_BUFFER_MS
        : Math.max(Math.floor(expiresInMs * 0.8), 1_000);

    this.refreshTimer = setTimeout(() => {
      if (!this.accessTokenState()) {
        return;
      }
      this.refreshToken().subscribe({
        error: err => {
          const status = err instanceof HttpErrorResponse ? err.status : 0;
          if (status === 401) {
            this.redirectToLogin('expired');
          }
        }
      });
    }, delayMs);
  }

  private clearRefreshTimer(): void {
    if (this.refreshTimer !== null) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  private revokeAndClear(): Observable<void> {
    return this.http
      .post<void>(`${this.authUrl}/logout`, {}, { withCredentials: true })
      .pipe(
        catchError(() => of(void 0)),
        finalize(() => this.clearSession()),
        map(() => void 0)
      );
  }

  private formatAuthError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error;
      if (typeof body === 'string' && body.trim()) {
        return body;
      }
      if (body && typeof body === 'object') {
        const detail = (body as { detail?: unknown; message?: unknown }).detail;
        if (typeof detail === 'string' && detail.trim()) {
          return detail;
        }
        if (Array.isArray(detail) && detail.length > 0) {
          const messages = detail
            .map(item =>
              item && typeof item === 'object' && 'msg' in item
                ? String((item as { msg: unknown }).msg)
                : JSON.stringify(item)
            )
            .filter(Boolean);
          if (messages.length > 0) {
            return messages.join('; ');
          }
        }
        const message = (body as { message?: unknown }).message;
        if (typeof message === 'string' && message.trim()) {
          return message;
        }
      }
      if (error.status === 401) {
        return 'Invalid email address or password.';
      }
      if (error.status === 403) {
        return 'You do not have permission to access the admin portal.';
      }
      if (error.status === 0) {
        return 'Unable to reach the server. Please check your connection and try again.';
      }
      return error.message || `Sign-in failed (status ${error.status}).`;
    }

    return error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
  }
}
