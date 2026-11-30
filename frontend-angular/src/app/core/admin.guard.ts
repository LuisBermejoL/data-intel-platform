import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Guardia de ruta exclusivo para administradores (ROLE_ADMIN).
 * Redirige a /dashboard a cualquier usuario que no cuente con permisos elevados.
 */
export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // El menú y esta guarda ayudan a navegar. Spring vuelve a comprobar el rol en cada petición administrativa.
  if (authService.isAuthenticated() && authService.isAdmin()) {
    return true;
  }

  router.navigate(['/dashboard']);
  return false;
};
