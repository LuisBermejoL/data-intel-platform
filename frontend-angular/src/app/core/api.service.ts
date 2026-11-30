import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { 
  AdminCreateUserRequest, 
  AdminUpdateUserRequest, 
  CategoryMetric, 
  DatabaseStats, 
  FilterRule, 
  ManagedUser, 
  PageResponse, 
  ProcessedRecord, 
  Source 
} from './models';

/**
 * Servicio reactivo para consumo de endpoints de negocio en Spring Boot:
 * registros procesados, métricas agregadas del dashboard, fuentes, reglas y gestión de base de datos y usuarios.
 */
@Injectable({
  providedIn: 'root'
})
export class ApiService {
  // Nginx reenvía estas rutas relativas a Spring Boot, por lo que el navegador conserva el mismo origen.
  private readonly baseUrl = '/api/v1';

  constructor(private http: HttpClient) {}

  // Registros procesados (con búsqueda instantánea Full-Text)
  getRecords(page = 0, size = 15, search = '', category = ''): Observable<PageResponse<ProcessedRecord>> {
    // Los filtros vacíos se omiten. El backend elige entre listado, categoría y búsqueda de texto completo.
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    if (search.trim()) {
      params = params.set('search', search.trim());
    }
    if (category.trim()) {
      params = params.set('category', category.trim());
    }

    return this.http.get<PageResponse<ProcessedRecord>>(`${this.baseUrl}/records`, { params });
  }

  // Consulta individual por UUID. El listado ya incluye el resumen que usa el modal actual.
  getRecordById(id: string): Observable<ProcessedRecord> {
    return this.http.get<ProcessedRecord>(`${this.baseUrl}/records/${id}`);
  }

  // Métricas agregadas para el Dashboard Ejecutivo
  getDashboardMetrics(): Observable<CategoryMetric[]> {
    return this.http.get<CategoryMetric[]>(`${this.baseUrl}/metrics/dashboard`);
  }

  // Reglas de filtrado
  getRules(): Observable<FilterRule[]> {
    return this.http.get<FilterRule[]>(`${this.baseUrl}/rules`);
  }

  // Spring asigna al propietario según el rol de la sesión y aplica los valores por defecto del modelo.
  createRule(rule: Partial<FilterRule>): Observable<FilterRule> {
    return this.http.post<FilterRule>(`${this.baseUrl}/rules`, rule);
  }

  deleteRule(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/rules/${id}`);
  }

  // Fuentes de extracción
  getSources(): Observable<Source[]> {
    return this.http.get<Source[]>(`${this.baseUrl}/sources`);
  }

  // El alta guarda metadatos de la URL. La descarga se hace más tarde en el worker.
  createSource(source: Partial<Source>): Observable<Source> {
    return this.http.post<Source>(`${this.baseUrl}/sources`, source);
  }

  deleteSource(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/sources/${id}`);
  }

  // Panel Administrativo: Gestión de Usuarios de la BD (Solo ROLE_ADMIN)
  getDatabaseUsers(): Observable<ManagedUser[]> {
    return this.http.get<ManagedUser[]>(`${this.baseUrl}/admin/database/users`);
  }

  createDatabaseUser(user: AdminCreateUserRequest): Observable<ManagedUser> {
    return this.http.post<ManagedUser>(`${this.baseUrl}/admin/database/users`, user);
  }

  updateDatabaseUser(id: string, user: AdminUpdateUserRequest): Observable<ManagedUser> {
    return this.http.put<ManagedUser>(`${this.baseUrl}/admin/database/users/${id}`, user);
  }

  deleteDatabaseUser(id: string): Observable<{ status: string; message: string }> {
    return this.http.delete<{ status: string; message: string }>(`${this.baseUrl}/admin/database/users/${id}`);
  }

  // Panel Administrativo de Base de Datos: Telemetría y Mantenimiento (Solo ROLE_ADMIN)
  getDatabaseStats(): Observable<DatabaseStats> {
    return this.http.get<DatabaseStats>(`${this.baseUrl}/admin/database/stats`);
  }

  runDatabaseVacuum(): Observable<{ status: string; message: string }> {
    return this.http.post<{ status: string; message: string }>(`${this.baseUrl}/admin/database/maintenance/vacuum`, {});
  }

  // El backend conserva el número indicado de filas recientes y las que tienen un análisis asociado.
  cleanupOrphanRecords(keepRecent = 100): Observable<{ status: string; deletedCount: number; message: string }> {
    return this.http.delete<{ status: string; deletedCount: number; message: string }>(
      `${this.baseUrl}/admin/database/records/cleanup?keepRecent=${keepRecent}`
    );
  }
}
