import {
  HttpContextToken,
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, switchMap, throwError } from 'rxjs';

import { API_BASE_URL, AuthService } from '../services/auth.service';

const AUTH_RETRY_ATTEMPTED = new HttpContextToken<boolean>(() => false);

const PUBLIC_AUTH_PATHS = [
  `${API_BASE_URL}/auth/login`,
  `${API_BASE_URL}/auth/refresh`,
  `${API_BASE_URL}/auth/register`,
  `${API_BASE_URL}/auth/logout`
];

function isPublicAuthRequest(url: string): boolean {
  return PUBLIC_AUTH_PATHS.some(path => url === path || url.startsWith(`${path}?`));
}

function withBearerToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE_URL)) {
    return next(req);
  }

  if (isPublicAuthRequest(req.url)) {
    return next(req.clone({ withCredentials: true }));
  }

  const authService = inject(AuthService);
  const existingToken = authService.getAccessToken();

  const sendWithRetry = (
    request: HttpRequest<unknown>,
    handler: HttpHandlerFn
  ): Observable<HttpEvent<unknown>> =>
    handler(request).pipe(
      catchError((error: unknown) => {
        if (
          !(error instanceof HttpErrorResponse) ||
          error.status !== 401 ||
          req.context.get(AUTH_RETRY_ATTEMPTED) ||
          !authService.isBrowser()
        ) {
          return throwError(() => error);
        }

        return authService.refreshToken().pipe(
          switchMap(newToken => {
            const retried = withBearerToken(
              req.clone({ context: req.context.set(AUTH_RETRY_ATTEMPTED, true) }),
              newToken
            );
            return handler(retried);
          }),
          catchError(refreshError => {
            const refreshStatus =
              refreshError instanceof HttpErrorResponse ? refreshError.status : 0;
            if (refreshStatus === 401) {
              authService.redirectToLogin('expired');
            }
            return throwError(() => error);
          })
        );
      })
    );

  // If we have an in-memory token that already expired, refresh before sending.
  if (existingToken && authService.isTokenExpired() && authService.isBrowser()) {
    return authService.refreshToken().pipe(
      switchMap(newToken =>
        sendWithRetry(
          withBearerToken(
            req.clone({ context: req.context.set(AUTH_RETRY_ATTEMPTED, true) }),
            newToken
          ),
          next
        )
      ),
      catchError(refreshError => {
        const refreshStatus =
          refreshError instanceof HttpErrorResponse ? refreshError.status : 0;
        if (refreshStatus === 401) {
          authService.redirectToLogin('expired');
        }
        return throwError(() => refreshError);
      })
    );
  }

  const authedRequest = existingToken ? withBearerToken(req, existingToken) : req;
  return sendWithRetry(authedRequest, next);
};
