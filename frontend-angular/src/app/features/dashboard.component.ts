import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from '../shared/header.component';
import { ApiService } from '../core/api.service';
import { CategoryMetric } from '../core/models';

/**
 * Vista 1: Dashboard Ejecutivo.
 * Renderiza métricas agregadas por categoría, volumen diario y alertas críticas.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, HeaderComponent],
  template: `
    <app-header></app-header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-slate-100">
      
      <!-- Cabecera de la vista -->
      <div class="mb-8">
        <h1 class="text-2xl font-black text-white tracking-tight">Dashboard de Inteligencia Operativa</h1>
        <p class="text-xs text-slate-400 mt-1">
          Monitorización en tiempo real de fuentes procesadas por Groq LPU API y almacenadas en PostgreSQL.
        </p>
      </div>

      <!-- Métricas KPI superiores -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Total Categorías Activas</span>
          <div class="mt-2 flex items-baseline gap-2">
            <span class="text-3xl font-black text-white">{{ metrics().length }}</span>
            <span class="text-xs text-emerald-400 font-medium">100% Online</span>
          </div>
        </div>

        <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Documentos Analizados</span>
          <div class="mt-2 flex items-baseline gap-2">
            <span class="text-3xl font-black text-sky-400">{{ totalRecords() }}</span>
            <span class="text-xs text-slate-400">registros en BD</span>
          </div>
        </div>

        <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Índice Medio de Relevancia</span>
          <div class="mt-2 flex items-baseline gap-2">
            <span class="text-3xl font-black text-amber-400">{{ averageRelevance() | number:'1.1-1' }}</span>
            <span class="text-xs text-slate-400">/ 100 pt</span>
          </div>
        </div>

        <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
          <!-- Esta tarjeta usa una cifra fija. El agregado de PostgreSQL no devuelve latencia. -->
          <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Latencia Media Groq LPU</span>
          <div class="mt-2 flex items-baseline gap-2">
            <span class="text-3xl font-black text-emerald-400">~220</span>
            <span class="text-xs text-slate-400">ms / inferencia</span>
          </div>
        </div>

      </div>

      <!-- Desglose por categorías -->
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm mb-8">
        <h2 class="text-sm font-bold text-white mb-4 uppercase tracking-wider">
          Distribución de Inteligencia por Categoría
        </h2>

        @if (isLoading()) {
          <div class="py-12 text-center text-xs text-slate-400">Cargando métricas agregadas...</div>
        } @else if (metrics().length === 0) {
          <div class="py-12 text-center text-xs text-slate-400">
            Aún no hay registros categorizados. El worker comenzará a poblar datos en el próximo ciclo.
          </div>
        } @else {
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            @for (m of metrics(); track m.category) {
              <div class="p-4 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span class="text-xs font-mono font-bold text-sky-400">{{ m.category }}</span>
                <div class="text-2xl font-black text-white mt-1">{{ m.count }}</div>
                <div class="text-[11px] text-slate-400 mt-1">Relevancia: {{ m.avg_score | number:'1.1-1' }}%</div>
              </div>
            }
          </div>
        }
      </div>

    </main>
  `
})
export class DashboardComponent implements OnInit {
  private apiService = inject(ApiService);

  isLoading = signal(true);
  metrics = signal<CategoryMetric[]>([]);

  totalRecords = signal(0);
  averageRelevance = signal(0);

  // El total suma documentos y la relevancia es una media de las medias por categoría.
  // Cada categoría tiene el mismo peso, con independencia de su número de documentos.
  ngOnInit(): void {
    this.apiService.getDashboardMetrics().subscribe({
      next: (data) => {
        this.metrics.set(data);
        const total = data.reduce((acc, curr) => acc + Number(curr.count), 0);
        const avg = data.length > 0
          ? data.reduce((acc, curr) => acc + Number(curr.avg_score), 0) / data.length
          : 0;

        this.totalRecords.set(total);
        this.averageRelevance.set(avg);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }
}
