import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth.service';

/**
 * Componente Standalone de autenticación empresarial y registro de nuevos usuarios.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-slate-100">
      <div class="sm:mx-auto sm:w-full sm:max-w-md">
        <div class="w-12 h-12 rounded-xl bg-sky-500 mx-auto flex items-center justify-center font-black text-xl text-white shadow-lg shadow-sky-500/30">
          AI
        </div>
        <h2 class="mt-4 text-center text-2xl font-extrabold text-white tracking-tight">
          Data Intel Platform
        </h2>
        <p class="mt-1 text-center text-xs text-slate-400 font-mono">
          Inferencia Groq LPU · Spring Boot 3 · PostgreSQL GIN
        </p>
      </div>

      <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div class="bg-slate-900 py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-slate-800">
          
          <!-- Pestañas de Login / Registro -->
          <div class="flex rounded-lg bg-slate-950 p-1 mb-6 border border-slate-800">
            <button type="button" (click)="activeTab.set('login')"
                    class="flex-1 py-1.5 text-xs font-semibold rounded-md transition"
                    [ngClass]="activeTab() === 'login' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'">
              Iniciar Sesión
            </button>
            <button type="button" (click)="activeTab.set('register')"
                    class="flex-1 py-1.5 text-xs font-semibold rounded-md transition"
                    [ngClass]="activeTab() === 'register' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'">
              Crear Cuenta
            </button>
          </div>

          @if (sessionEnded) {
            <p role="status" class="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              Tu sesión ya no es válida. Vuelve a iniciar sesión para continuar.
            </p>
          }
          <!-- Formulario de Login -->
          @if (activeTab() === 'login') {
            <form [formGroup]="loginForm" (ngSubmit)="onLoginSubmit()" class="space-y-4">
              <div>
                <label for="username" class="block text-xs font-semibold text-slate-300">Usuario</label>
                <input id="username" type="text" formControlName="username"
                       class="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                       placeholder="admin o tu usuario">
              </div>

              <div>
                <label for="password" class="block text-xs font-semibold text-slate-300">Contraseña</label>
                <input id="password" type="password" formControlName="password"
                       class="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                       placeholder="••••••••••••">
              </div>

              @if (errorMessage()) {
                <div class="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {{ errorMessage() }}
                </div>
              }

              <button type="submit" [disabled]="loginForm.invalid || isLoading()"
                      class="w-full flex justify-center py-2.5 px-4 rounded-lg shadow-sm text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed transition">
                {{ isLoading() ? 'Autenticando...' : 'Iniciar Sesión' }}
              </button>
            </form>
          } @else {
            <!-- Formulario de Registro Público -->
            <form [formGroup]="registerForm" (ngSubmit)="onRegisterSubmit()" class="space-y-4">
              <div>
                <label for="reg-username" class="block text-xs font-semibold text-slate-300">Nombre de Usuario</label>
                <input id="reg-username" type="text" formControlName="username"
                       class="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                       placeholder="ej. analista1">
                @if (registerForm.get('username')?.touched && registerForm.get('username')?.invalid) {
                  <span class="text-[11px] text-rose-400 mt-1 block">Mínimo 3 caracteres alfanuméricos</span>
                }
              </div>

              <div>
                <label for="reg-email" class="block text-xs font-semibold text-slate-300">Correo Electrónico</label>
                <input id="reg-email" type="email" formControlName="email"
                       class="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                       placeholder="analista@empresa.com">
                @if (registerForm.get('email')?.touched && registerForm.get('email')?.invalid) {
                  <span class="text-[11px] text-rose-400 mt-1 block">Correo electrónico inválido</span>
                }
              </div>

              <div>
                <label for="reg-password" class="block text-xs font-semibold text-slate-300">Contraseña</label>
                <input id="reg-password" type="password" formControlName="password"
                       class="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                       placeholder="Mínimo 8 caracteres">
                @if (registerForm.get('password')?.touched && registerForm.get('password')?.invalid) {
                  <span class="text-[11px] text-rose-400 mt-1 block">La contraseña debe tener al menos 8 caracteres</span>
                }
              </div>

              @if (errorMessage()) {
                <div class="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {{ errorMessage() }}
                </div>
              }

              <button type="submit" [disabled]="registerForm.invalid || isLoading()"
                      class="w-full flex justify-center py-2.5 px-4 rounded-lg shadow-sm text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:cursor-not-allowed transition">
                {{ isLoading() ? 'Registrando cuenta...' : 'Crear Cuenta de Analista' }}
              </button>
            </form>
          }

          <div class="mt-6 pt-5 border-t border-slate-800/80 text-center">
            <span class="text-[11px] text-slate-500">Acceso restringido · Autenticación JWT HMAC-SHA512</span>
          </div>

        </div>
      </div>
    </div>
  `
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  // El aviso se activa si una guarda o el interceptor redirigieron aquí por una sesión inválida.
  readonly sessionEnded = inject(ActivatedRoute).snapshot.queryParamMap.get('reason') === 'session';

  activeTab = signal<'login' | 'register'>('login');
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);

  // Las comprobaciones del formulario dan respuesta inmediata. La autenticación se hace en Spring.
  loginForm = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  // El backend vuelve a validar formato y unicidad, y asigna el rol de analista.
  registerForm = this.fb.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  // Si el token aún tiene vigencia, la ruta de entrada redirige al panel habitual.
  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  // Mientras está en curso la petición se deshabilita el botón, y al completarse se entra en el Dashboard.
  onLoginSubmit(): void {
    if (this.loginForm.invalid) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { username, password } = this.loginForm.value;
    this.authService.login({ username: username!, password: password! }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.message || 'Error de credenciales o servidor no alcanzable.');
      }
    });
  }

  // Crear una cuenta y abrir su sesión son parte de la misma respuesta del servidor.
  onRegisterSubmit(): void {
    if (this.registerForm.invalid) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { username, email, password } = this.registerForm.value;
    this.authService.register({ username: username!, email: email!, password: password! }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.message || 'Error en el registro del nuevo usuario.');
      }
    });
  }
}
