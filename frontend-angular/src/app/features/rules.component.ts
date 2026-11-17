import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../../shared/header.component';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FilterRule, Source } from '../../core/models';

/**
 * Vista 3: Gestión de Fuentes de Scraping y Reglas Heurísticas.
 */
@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderComponent],
  template: `
    <app-header></app-header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-slate-100">
      
      <div class="mb-8">
        <h1 class="text-2xl font-black text-white tracking-tight">Gestión de Fuentes & Reglas de Ingesta</h1>
        <p class="text-xs text-slate-400 mt-1">Configuración dinámica consumida por el Worker de Python a través de endpoints seguros.</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        <!-- Bloque 1: Fuentes de Extracción Web -->
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-white uppercase tracking-wider">Orígenes Web Activos</h2>
            <span class="text-xs font-mono text-sky-400">{{ sources().length }} configuradas</span>
          </div>

          <!-- Formulario rápido de creación de fuente (Sólo ADMIN) -->
          @if (authService.isAdmin()) {
            <form (ngSubmit)="addSource()" class="flex gap-2">
              <input type="text" [(ngModel)]="newSourceName" name="sName" placeholder="Nombre (ej. TechCrunch)"
                     class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white flex-1 focus:outline-none focus:border-sky-500">
              <input type="url" [(ngModel)]="newSourceUrl" name="sUrl" placeholder="https://..."
                     class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white flex-1 focus:outline-none focus:border-sky-500">
              <button type="submit" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-bold transition">
                + Añadir
              </button>
            </form>
          }

          <div class="divide-y divide-slate-800/80 max-h-96 overflow-y-auto">
            @for (s of sources(); track s.id) {
              <div class="py-3 flex items-center justify-between">
                <div>
                  <span class="text-xs font-bold text-white block">{{ s.name }}</span>
                  <span class="text-[11px] text-slate-400 font-mono truncate block">{{ s.urlOrigin }}</span>
                </div>
                <div class="flex items-center gap-3">
                  <span class="text-[10px] px-2 py-0.5 rounded font-mono bg-slate-800 text-emerald-400 border border-slate-700">
                    {{ s.sourceType }} ({{ s.pollFrequencyMinutes }}m)
                  </span>
                  @if (authService.isAdmin()) {
                    <button (click)="removeSource(s.id)" class="text-xs text-red-400 hover:text-red-300 font-bold">&times;</button>
                  }
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Bloque 2: Palabras Clave de Pre-Filtrado Heurístico -->
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-white uppercase tracking-wider">Reglas Heurísticas (Filtro en Memoria)</h2>
            <span class="text-xs font-mono text-sky-400">{{ rules().length }} palabras clave</span>
          </div>

          <!-- Formulario rápido de creación de regla (Sólo ADMIN) -->
          @if (authService.isAdmin()) {
            <form (ngSubmit)="addRule()" class="flex gap-2">
              <input type="text" [(ngModel)]="newKeyword" name="rKw" placeholder="Palabra clave (ej. liquidez)"
                     class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white flex-1 focus:outline-none focus:border-sky-500">
              <select [(ngModel)]="newCategory" name="rCat"
                      class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white focus:outline-none focus:border-sky-500">
                <option value="TECNOLOGIA">Tecnología</option>
                <option value="ECONOMIA">Economía</option>
                <option value="REGULATORIO">Regulatorio</option>
                <option value="OPERACIONES">Operaciones</option>
              </select>
              <button type="submit" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-bold transition">
                + Añadir
              </button>
            </form>
          }

          <div class="divide-y divide-slate-800/80 max-h-96 overflow-y-auto">
            @for (r of rules(); track r.id) {
              <div class="py-3 flex items-center justify-between">
                <div>
                  <span class="text-xs font-bold text-white block">{{ r.keyword }}</span>
                  <span class="text-[10px] text-slate-400 font-mono">Peso de ponderación: {{ r.weight }}</span>
                </div>
                <div class="flex items-center gap-3">
                  <span class="text-[10px] px-2 py-0.5 rounded font-mono bg-slate-800 text-sky-400 border border-slate-700">
                    {{ r.category }}
                  </span>
                  @if (authService.isAdmin()) {
                    <button (click)="removeRule(r.id)" class="text-xs text-red-400 hover:text-red-300 font-bold">&times;</button>
                  }
                </div>
              </div>
            }
          </div>
        </div>

      </div>

    </main>
  `
})
export class RulesComponent implements OnInit {
  private apiService = inject(ApiService);
  public authService = inject(AuthService);

  sources = signal<Source[]>([]);
  rules = signal<FilterRule[]>([]);

  newSourceName = '';
  newSourceUrl = '';
  newKeyword = '';
  newCategory = 'TECNOLOGIA';

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.apiService.getSources().subscribe(data => this.sources.set(data));
    this.apiService.getRules().subscribe(data => this.rules.set(data));
  }

  addSource(): void {
    if (!this.newSourceName || !this.newSourceUrl) return;
    this.apiService.createSource({
      name: this.newSourceName,
      urlOrigin: this.newSourceUrl,
      sourceType: 'SCRAPING_HTML',
      pollFrequencyMinutes: 30
    }).subscribe(() => {
      this.newSourceName = '';
      this.newSourceUrl = '';
      this.loadData();
    });
  }

  removeSource(id: string): void {
    this.apiService.deleteSource(id).subscribe(() => this.loadData());
  }

  addRule(): void {
    if (!this.newKeyword) return;
    this.apiService.createRule({
      keyword: this.newKeyword,
      category: this.newCategory,
      weight: 1.0
    }).subscribe(() => {
      this.newKeyword = '';
      this.loadData();
    });
  }

  removeRule(id: string): void {
    this.apiService.deleteRule(id).subscribe(() => this.loadData());
  }
}
