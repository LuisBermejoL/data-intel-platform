import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Interceptor funcional HTTP (Angular 18+).
 * Inyecta automáticamente la cabecera Authorization: Bearer <JWT>
 * en todas las peticiones salientes hacia la API.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Las rutas relativas de negocio pertenecen al backend local. Se dejan fuera el inicio de sesión,
  // el registro y las consultas públicas desde el navegador, como OpenRouter u OpenStreetMap.
  if (!req.url.startsWith('/api/v1/') || req.url.startsWith('/api/v1/auth/')) {
    return next(req);
  }

  const authService = inject(AuthService);
  const router = inject(Router);
  // Se captura el token de esta petición para comparar la misma sesión cuando vuelva el resultado.
  const token = authService.token();

  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(request).pipe(catchError((error: unknown) => {
    // Si otra petición ya cerró la sesión o el usuario volvió a entrar, conservar el estado actual.
    if (error instanceof HttpErrorResponse && error.status === 401 && token && token === authService.token()) {
      authService.logout();
      void router.navigate(['/login'], { queryParams: { reason: 'session' }, replaceUrl: true });
    }
    return throwError(() => error);
  }));
};
