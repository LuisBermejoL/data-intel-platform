import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { ApiService } from '../core/api.service';
import { ProcessedRecord } from '../core/models';

/**
 * Vista 2: Explorador de Registros con Búsqueda Instantánea Full-Text (GIN).
 * Ofrece filtrado por categoría, paginación reactiva y modal comparativo.
 */
@Component({
  selector: 'app-records',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderComponent],
  template: `
    <app-header></app-header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-slate-100">
      
      <!-- Título y buscador reactivo -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 class="text-2xl font-black text-white tracking-tight">Explorador de Registros</h1>
          <p class="text-xs text-slate-400 mt-1">Búsqueda nativa Full-Text en español con índice PostgreSQL GIN (latencia sub-100ms).</p>
        </div>

        <!-- Filtros y Barra de Búsqueda -->
        <div class="flex items-center gap-3 w-full md:w-auto">
          <select [(ngModel)]="selectedCategory" (change)="onFilterChange()"
                  class="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500">
            <option value="">Todas las categorías</option>
            <option value="TECNOLOGIA">Tecnología</option>
            <option value="ECONOMIA">Economía</option>
            <option value="REGULATORIO">Regulatorio</option>
            <option value="OPERACIONES">Operaciones</option>
            <option value="OTRO">Otro</option>
          </select>

          <input type="text" [(ngModel)]="searchQuery" (keyup.enter)="onSearch()"
                 placeholder="Buscar por concepto o palabra clave..."
                 class="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 w-full md:w-64 focus:outline-none focus:border-sky-500">
          
          <button (click)="onSearch()" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold transition">
            Buscar
          </button>
        </div>
      </div>

      <!-- Tabla de Registros -->
      <div class="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-sm">
        @if (isLoading()) {
          <div class="py-16 text-center text-xs text-slate-400">Consultando índice Full-Text...</div>
        } @else if (records().length === 0) {
          <div class="py-16 text-center text-xs text-slate-400">No se encontraron registros que coincidan con la búsqueda.</div>
        } @else {
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-800 bg-slate-950/40 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th class="px-5 py-3">Título / Noticia</th>
                <th class="px-5 py-3">Categoría</th>
                <th class="px-5 py-3">Score Relevancia</th>
                <th class="px-5 py-3">Keywords IA</th>
                <th class="px-5 py-3">Fecha</th>
                <th class="px-5 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/60 text-xs text-slate-300">
              @for (r of records(); track r.id) {
                <tr class="hover:bg-slate-800/30 transition">
                  <td class="px-5 py-3.5 max-w-sm">
                    <span class="font-semibold text-white block truncate">{{ r.title }}</span>
                    <span class="text-[11px] text-slate-400 truncate block mt-0.5">{{ r.summary }}</span>
                  </td>
                  <td class="px-5 py-3.5">
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-sky-400 border border-slate-700">
                      {{ r.category }}
                    </span>
                  </td>
                  <td class="px-5 py-3.5 font-mono font-bold" [ngClass]="r.relevanceScore >= 80 ? 'text-amber-400' : 'text-slate-300'">
                    {{ r.relevanceScore | number:'1.1-1' }}%
                  </td>
                  <td class="px-5 py-3.5">
                    <div class="flex flex-wrap gap-1 max-w-xs">
                      @for (kw of r.detectedKeywords.slice(0, 3); track kw) {
                        <span class="px-1.5 py-0.5 rounded text-[10px] bg-slate-800/80 text-slate-300">{{ kw }}</span>
                      }
                    </div>
                  </td>
                  <td class="px-5 py-3.5 text-slate-400 text-[11px]">
                    {{ r.processedAt | date:'short' }}
                  </td>
                  <td class="px-5 py-3.5 text-right">
                    <button (click)="openDetail(r)" class="text-xs text-sky-400 hover:text-sky-300 font-semibold underline">
                      Inspeccionar
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>

      <!-- Modal de Detalle Comparativo -->
      @if (activeModalRecord(); as rec) {
        <div class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div class="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div class="flex justify-between items-start">
              <div>
                <span class="text-[10px] font-mono text-sky-400 uppercase tracking-wider block">{{ rec.category }} · Score {{ rec.relevanceScore }}%</span>
                <h3 class="text-lg font-bold text-white mt-1">{{ rec.title }}</h3>
              </div>
              <button (click)="closeDetail()" class="text-slate-400 hover:text-white text-lg font-bold">&times;</button>
            </div>

            <div class="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
              <span class="font-bold text-slate-200 block">Resumen Ejecutivo Generado por Groq LPU:</span>
              <p class="leading-relaxed">{{ rec.summary }}</p>
            </div>

            <div class="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800">
              <span>Fuente: <a [href]="rec.sourceUrl" target="_blank" rel="noopener noreferrer" class="text-sky-400 underline">{{ rec.sourceUrl }}</a></span>
              <span>Tokens Groq: {{ rec.metadataJson.groqTokensUsed || 'N/A' }}</span>
            </div>
          </div>
        </div>
      }

    </main>
  `
})
export class RecordsComponent implements OnInit {
  private apiService = inject(ApiService);

  isLoading = signal(true);
  records = signal<ProcessedRecord[]>([]);
  activeModalRecord = signal<ProcessedRecord | null>(null);

  searchQuery = '';
  selectedCategory = '';

  ngOnInit(): void {
    this.loadRecords();
  }

  // Esta pantalla solicita la primera página de 20 registros y conserva los filtros del formulario.
  loadRecords(): void {
    this.isLoading.set(true);
    this.apiService.getRecords(0, 20, this.searchQuery, this.selectedCategory).subscribe({
      next: (page) => {
        this.records.set(page.content);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  // La búsqueda con botón aplica el texto introducido usando los filtros actuales.
  onSearch(): void {
    this.loadRecords();
  }

  // Cambiar de categoría consulta de nuevo con el texto que ya está en el formulario.
  onFilterChange(): void {
    this.loadRecords();
  }

  // El título, el resumen y los metadatos ya vienen en el listado, así que abrir el modal no requiere otra petición.
  openDetail(r: ProcessedRecord): void {
    this.activeModalRecord.set(r);
  }

  // La plantilla retira el modal al eliminar el registro seleccionado.
  closeDetail(): void {
    this.activeModalRecord.set(null);
  }
}
