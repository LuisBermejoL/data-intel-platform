import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, UserSession } from './models';

/**
 * Servicio reactivo de autenticación en Angular con Signals.
 * Gestiona el estado de sesión y persiste el JWT en almacenamiento local seguro.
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
  public readonly isAuthenticated = computed(() => !!this.currentUserSignal());
  public readonly isAdmin = computed(() => this.currentUserSignal()?.role === 'ROLE_ADMIN');
  public readonly token = computed(() => this.currentUserSignal()?.token ?? null);

  constructor(private http: HttpClient) {}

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

  logout(): void {
    localStorage.removeItem(this.storageKey);
    this.currentUserSignal.set(null);
  }

  private saveSession(session: UserSession): void {
    localStorage.setItem(this.storageKey, JSON.stringify(session));
    this.currentUserSignal.set(session);
  }

  private loadStoredSession(): UserSession | null {
    try {
      const stored = localStorage.getItem(this.storageKey);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }
}
