import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { RoleName } from '../models/user.model';
import { AuthService } from '../services/auth.service';

export function roleGuard(...allowedRoles: RoleName[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const role = authService.currentRole();

    if (role && allowedRoles.includes(role)) {
      return true;
    }

    return router.createUrlTree(['/']);
  };
}
