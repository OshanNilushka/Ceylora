import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const IGNORED_401_PATHS = ['/auth/login', '/auth/register', '/users/me/password'];

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        const isAuthCredentialEndpoint = IGNORED_401_PATHS.some((path) => req.url.includes(path));

        if (!isAuthCredentialEndpoint && authService.getToken()) {
          authService.clearSession();
          void router.navigate(['/auth/login'], {
            queryParams: { reason: 'session-expired' },
          });
        }
      }

      return throwError(() => error);
    })
  );
};
