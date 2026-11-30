import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth.service';

/**
 * Componente Standalone de navegación superior con badges de usuario y cierre de sesión.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <header class="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-3 flex flex-wrap items-center justify-between gap-3">
        
        <!-- Logo y título del sistema -->
        <div class="flex items-center space-x-3">
          <div class="w-9 h-9 rounded-lg bg-sky-500 flex items-center justify-center font-bold text-white shadow-md shadow-sky-500/20">
            AI
          </div>
          <div>
            <span class="font-extrabold text-base tracking-tight text-white block leading-tight">Data Intel Platform</span>
            <span class="text-xs text-sky-400 font-mono block">Llama-3.3-70B · Spring Boot 3</span>
          </div>
        </div>

        <!-- Enlaces de navegación -->
        <nav class="order-last w-full xl:order-none xl:w-auto flex flex-wrap items-center gap-1" aria-label="Navegación principal">
          <a routerLink="/modelos-ia" routerLinkActive="bg-slate-800 text-sky-400 font-medium" ariaCurrentWhenActive="page"
             class="px-3 py-1.5 rounded-md text-xs sm:text-sm text-slate-300 hover:bg-slate-800 transition">
            Modelos IA
          </a>
          <a routerLink="/viajes" routerLinkActive="bg-slate-800 text-sky-400 font-medium" ariaCurrentWhenActive="page"
             class="px-3 py-1.5 rounded-md text-xs sm:text-sm text-slate-300 hover:bg-slate-800 transition">
            Viajes
          </a>
          <a routerLink="/dashboard" routerLinkActive="bg-slate-800 text-sky-400 font-medium"
             class="px-3 py-1.5 rounded-md text-xs sm:text-sm text-slate-300 hover:text-white hover:bg-slate-800/60 transition">
            Dashboard
          </a>
          <a routerLink="/records" routerLinkActive="bg-slate-800 text-sky-400 font-medium"
             class="px-3 py-1.5 rounded-md text-xs sm:text-sm text-slate-300 hover:text-white hover:bg-slate-800/60 transition">
            Explorador
          </a>
          <a routerLink="/rules" routerLinkActive="bg-slate-800 text-sky-400 font-medium"
             class="px-3 py-1.5 rounded-md text-xs sm:text-sm text-slate-300 hover:text-white hover:bg-slate-800/60 transition">
            Fuentes & Reglas
          </a>
          @if (authService.isAdmin()) {
            <a routerLink="/database" routerLinkActive="bg-amber-500/20 text-amber-300 font-medium border-amber-500/30"
               class="px-3 py-1.5 rounded-md text-xs sm:text-sm text-amber-400 hover:text-amber-200 hover:bg-amber-500/10 border border-transparent transition flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              Base de Datos
            </a>
          }
        </nav>

        <!-- Información de Usuario & Logout -->
        <div class="flex items-center space-x-3">
          <div class="hidden sm:block text-right">
            <span class="text-xs font-semibold text-slate-200 block">{{ authService.currentUser()?.username }}</span>
            <span class="text-[10px] text-slate-400 uppercase font-mono tracking-wider">{{ authService.currentUser()?.role?.replace('ROLE_', '') }}</span>
          </div>
          <button (click)="logout()"
                  class="px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-red-500/20 hover:text-red-300 text-slate-300 border border-slate-700 transition">
            Salir
          </button>
        </div>

      </div>
    </header>
  `
})
export class HeaderComponent {
  public authService = inject(AuthService);

  // Tras limpiar la sesión, ir a login sin conservar la pantalla protegida en memoria.
  logout(): void {
    this.authService.logout();
    window.location.href = '/login';
  }
}
