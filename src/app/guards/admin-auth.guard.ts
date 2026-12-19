import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { AuthService } from '../services/auth.service';

export const adminAuthGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.ensureAdminSession().pipe(
    map(status => {
      if (status === 'authorized') {
        return true;
      }

      const queryParams: Record<string, string> = {};
      if (status === 'forbidden') {
        queryParams['reason'] = 'forbidden';
      } else if (state.url && state.url !== '/admin/login') {
        queryParams['returnUrl'] = state.url;
      }

      return router.createUrlTree(['/admin/login'], { queryParams });
    })
  );
};

export const adminLoginGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.hasValidAccessToken() && authService.isAdmin()) {
    return router.createUrlTree(['/admin']);
  }

  return true;
};
