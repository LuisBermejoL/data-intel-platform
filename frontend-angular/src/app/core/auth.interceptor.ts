import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

/**
 * Interceptor funcional HTTP (Angular 18+).
 * Inyecta automáticamente la cabecera Authorization: Bearer <JWT>
 * en todas las peticiones salientes hacia la API.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();

  // No adjuntar token a rutas públicas de login
  if (token && !req.url.includes('/api/v1/auth/login')) {
    const cloned = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    return next(cloned);
  }

  return next(req);
};
