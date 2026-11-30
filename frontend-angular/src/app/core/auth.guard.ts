import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Guardia funcional de rutas que previene el acceso no autenticado a la plataforma.
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  // Distingue una sesión guardada que ha caducado de la primera visita sin sesión.
  // Devolver un UrlTree permite que el router resuelva el destino como parte de la navegación.
  if (authService.currentUser()) {
    authService.logout();
    return router.createUrlTree(['/login'], { queryParams: { reason: 'session' } });
  }

  return router.createUrlTree(['/login']);
};
