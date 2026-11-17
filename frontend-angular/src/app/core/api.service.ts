import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CategoryMetric, FilterRule, PageResponse, ProcessedRecord, Source } from './models';

/**
 * Servicio reactivo para consumo de endpoints de negocio en Spring Boot:
 * registros procesados, métricas agregadas del dashboard, fuentes y reglas.
 */
@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly baseUrl = '/api/v1';

  constructor(private http: HttpClient) {}

  // Registros procesados (con búsqueda instantánea Full-Text)
  getRecords(page = 0, size = 15, search = '', category = ''): Observable<PageResponse<ProcessedRecord>> {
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

  createSource(source: Partial<Source>): Observable<Source> {
    return this.http.post<Source>(`${this.baseUrl}/sources`, source);
  }

  deleteSource(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/sources/${id}`);
  }
}
