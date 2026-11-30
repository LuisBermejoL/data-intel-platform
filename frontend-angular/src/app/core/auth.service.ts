import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, UserSession } from './models';

/**
 * Servicio reactivo de autenticación en Angular con Signals.
 * Gestiona el estado de sesión y persiste el JWT en el almacenamiento local del navegador.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly apiUrl = '/api/v1/auth';
  private readonly storageKey = 'intel_auth_session';

  // Señal principal de estado del usuario
  private currentUserSignal = signal<UserSession | null>(this.loadStoredSession());

  // Señales computadas
  public readonly currentUser = this.currentUserSignal.asReadonly();
  public readonly isAdmin = computed(() => this.currentUserSignal()?.role === 'ROLE_ADMIN');
  public readonly token = computed(() => this.currentUserSignal()?.token ?? null);

  constructor(private http: HttpClient) {}

  // El cliente lee exp (segundos Unix) para detectar caducidad antes de navegar.
  // La firma, el rol y la autorización real se verifican en Spring, no en el navegador.
  isAuthenticated(): boolean {
    const token = this.token();
    if (!token) return false;
    try {
      const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const { exp } = JSON.parse(atob(payload));
      return typeof exp === 'number' && Number.isFinite(exp) && exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  // Solo se reemplaza la sesión local tras recibir un JWT del servidor.
  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap(response => {
        const session: UserSession = {
          userId: response.userId,
          username: response.username,
          email: response.email,
          role: response.role,
          token: response.token
        };
        this.saveSession(session);
      })
    );
  }

  // El registro público abre directamente la sesión de la nueva cuenta de analista.
  register(credentials: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, credentials).pipe(
      tap(response => {
        const session: UserSession = {
          userId: response.userId,
          username: response.username,
          email: response.email,
          role: response.role,
          token: response.token
        };
        this.saveSession(session);
      })
    );
  }

  // Se limpian la copia persistida y la señal para actualizar de inmediato los permisos visibles.
  logout(): void {
    localStorage.removeItem(this.storageKey);
    this.currentUserSignal.set(null);
  }

  // La copia en localStorage permite recuperar sesión al recargar el mismo origen.
  private saveSession(session: UserSession): void {
    localStorage.setItem(this.storageKey, JSON.stringify(session));
    this.currentUserSignal.set(session);
  }

  // Una copia ausente o ilegible se trata como falta de sesión. La comprobación de exp se hace al navegar.
  private loadStoredSession(): UserSession | null {
    try {
      const stored = localStorage.getItem(this.storageKey);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }
}
