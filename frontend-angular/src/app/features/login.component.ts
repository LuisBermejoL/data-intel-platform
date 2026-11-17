import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth.service';

/**
 * Componente Standalone de inicio de sesión empresarial.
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
        <div class="bg-slate-900 py-8 px-6 shadow-2xl rounded-xl sm:px-10 border border-slate-800">
          
          <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="space-y-5">
            <div>
              <label for="username" class="block text-xs font-semibold text-slate-300">Usuario</label>
              <input id="username" type="text" formControlName="username"
                     class="mt-1 block w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                     placeholder="admin">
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

          <div class="mt-6 pt-5 border-t border-slate-800/80 text-center">
            <span class="text-[11px] text-slate-500">Credenciales por defecto: <code class="text-sky-400">admin</code> / <code class="text-sky-400">AdminSecure2026!</code></span>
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

  isLoading = signal(false);
  errorMessage = signal<string | null>(null);

  loginForm = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  onSubmit(): void {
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
}
