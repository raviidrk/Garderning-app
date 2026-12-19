import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { authInterceptor } from '../interceptors/auth.interceptor';
import { UserProfile } from '../models/auth.model';
import { API_BASE_URL, AuthService } from './auth.service';

const ADMIN_USER: UserProfile = {
  id: 'USR000001',
  email: 'admin@babuorganic.com',
  phone_number: '9840012345',
  first_name: 'Ranjith',
  last_name: 'Kumar',
  is_active: true,
  roles: ['admin'],
  created_at: '2026-12-01T10:00:00+05:30',
  modified_at: '2026-12-01T10:00:00+05:30'
};

describe('AuthService & authInterceptor', () => {
  let service: AuthService;
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin/login', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    service.clearSession();
    httpMock.verify();
  });

  it('logs in with credentials, fetches user profile, and exposes display name and initials', () => {
    let result: UserProfile | undefined;
    service.login({ email: 'admin@babuorganic.com', password: 'secret' }).subscribe(user => {
      result = user;
    });

    const loginReq = httpMock.expectOne(`${API_BASE_URL}/auth/login`);
    expect(loginReq.request.method).toBe('POST');
    expect(loginReq.request.withCredentials).toBe(true);
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({ access_token: 'tok-1', token_type: 'bearer', expires_in: 900 });

    const meReq = httpMock.expectOne(`${API_BASE_URL}/users/me`);
    expect(meReq.request.method).toBe('GET');
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer tok-1');
    meReq.flush(ADMIN_USER);

    expect(result?.id).toBe('USR000001');
    expect(service.getAccessToken()).toBe('tok-1');
    expect(service.userDisplayName()).toBe('Ranjith Kumar');
    expect(service.userInitials()).toBe('RK');
    expect(service.userRoleLabel()).toBe('Admin');
  });

  it('rejects non-admin users and revokes session via logout', () => {
    let errorMessage = '';
    service.login({ email: 'user@example.com', password: 'secret' }).subscribe({
      error: err => {
        errorMessage = err.message;
      }
    });

    httpMock
      .expectOne(`${API_BASE_URL}/auth/login`)
      .flush({ access_token: 'tok-user', token_type: 'bearer', expires_in: 900 });

    httpMock
      .expectOne(`${API_BASE_URL}/users/me`)
      .flush({ ...ADMIN_USER, roles: ['customer'] });

    const logoutReq = httpMock.expectOne(`${API_BASE_URL}/auth/logout`);
    expect(logoutReq.request.withCredentials).toBe(true);
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });

    expect(errorMessage).toContain('administrator access');
    expect(service.getAccessToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
  });

  it('refreshes once on 401 and retries the original request with the new bearer token', () => {
    service.login({ email: 'admin@babuorganic.com', password: 'secret' }).subscribe();
    httpMock
      .expectOne(`${API_BASE_URL}/auth/login`)
      .flush({ access_token: 'tok-old', token_type: 'bearer', expires_in: 900 });
    httpMock.expectOne(`${API_BASE_URL}/users/me`).flush(ADMIN_USER);

    let items: unknown;
    http.get(`${API_BASE_URL}/category`).subscribe(res => (items = res));

    const firstAttempt = httpMock.expectOne(`${API_BASE_URL}/category`);
    expect(firstAttempt.request.headers.get('Authorization')).toBe('Bearer tok-old');
    firstAttempt.flush({ detail: 'Token expired' }, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpMock.expectOne(`${API_BASE_URL}/auth/refresh`);
    expect(refreshReq.request.withCredentials).toBe(true);
    refreshReq.flush({ access_token: 'tok-new', token_type: 'bearer', expires_in: 900 });

    const retried = httpMock.expectOne(`${API_BASE_URL}/category`);
    expect(retried.request.headers.get('Authorization')).toBe('Bearer tok-new');
    retried.flush({ items: [] });

    expect(items).toEqual({ items: [] });
  });

  it('clears session and redirects to /admin/login when refresh returns 401', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    service.login({ email: 'admin@babuorganic.com', password: 'secret' }).subscribe();
    httpMock
      .expectOne(`${API_BASE_URL}/auth/login`)
      .flush({ access_token: 'tok-old', token_type: 'bearer', expires_in: 900 });
    httpMock.expectOne(`${API_BASE_URL}/users/me`).flush(ADMIN_USER);

    let failedStatus = 0;
    http.get(`${API_BASE_URL}/products`).subscribe({
      error: err => (failedStatus = err.status)
    });

    httpMock
      .expectOne(`${API_BASE_URL}/products`)
      .flush({ detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    httpMock
      .expectOne(`${API_BASE_URL}/auth/refresh`)
      .flush({ detail: 'Invalid refresh token' }, { status: 401, statusText: 'Unauthorized' });

    expect(failedStatus).toBe(401);
    expect(service.getAccessToken()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/admin/login'], {
      queryParams: { reason: 'expired' }
    });
  });

  it('calls logout with credentials, clears session, and navigates to /admin/login', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl');
    service.logout().subscribe();

    const logoutReq = httpMock.expectOne(`${API_BASE_URL}/auth/logout`);
    expect(logoutReq.request.method).toBe('POST');
    expect(logoutReq.request.withCredentials).toBe(true);
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.getAccessToken()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith('/admin/login');
  });

  it('ensureAdminSession refreshes on reload and returns unauthenticated when refresh fails', () => {
    let status = '';
    service.ensureAdminSession().subscribe(res => (status = res));

    httpMock
      .expectOne(`${API_BASE_URL}/auth/refresh`)
      .flush({ detail: 'Missing refresh token' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe('unauthenticated');
  });

  it('does not refresh in the background after token expiration and refreshes only on the next request', () => {
    vi.useFakeTimers();
    try {
      service.login({ email: 'admin@babuorganic.com', password: 'secret' }).subscribe();
      httpMock
        .expectOne(`${API_BASE_URL}/auth/login`)
        .flush({ access_token: 'tok-old', token_type: 'bearer', expires_in: 60 });
      httpMock.expectOne(`${API_BASE_URL}/users/me`).flush(ADMIN_USER);

      // Advance well past token expiration with no user operations.
      vi.advanceTimersByTime(120_000);
      httpMock.expectNone(`${API_BASE_URL}/auth/refresh`);
      expect(service.isTokenExpired()).toBe(true);

      // Triggering an API request refreshes on demand before sending the request.
      let items: unknown;
      http.get(`${API_BASE_URL}/category`).subscribe(res => (items = res));

      const refreshReq = httpMock.expectOne(`${API_BASE_URL}/auth/refresh`);
      expect(refreshReq.request.withCredentials).toBe(true);
      refreshReq.flush({ access_token: 'tok-new', token_type: 'bearer', expires_in: 900 });

      const apiReq = httpMock.expectOne(`${API_BASE_URL}/category`);
      expect(apiReq.request.headers.get('Authorization')).toBe('Bearer tok-new');
      apiReq.flush({ items: [] });

      expect(items).toEqual({ items: [] });
    } finally {
      vi.useRealTimers();
    }
  });
});
