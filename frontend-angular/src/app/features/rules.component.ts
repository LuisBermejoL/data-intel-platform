import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../shared/header.component';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { FilterRule, Source } from '../core/models';

/**
 * Vista de Gestión de Fuentes de Ingesta y Reglas Heurísticas Multi-Tenant.
 * - Administradores (ROLE_ADMIN): Crean y eliminan fuentes y reglas GLOBALES (consumidas por el worker).
 * - Analistas / Usuarios normales (ROLE_ANALYST): Crean fuentes y reglas PRIVADAS visibles únicamente para ellos,
 *   y solo pueden eliminar sus propias creaciones.
 */
@Component({
  selector: 'app-rules',
  standalone: true,
  imports: [CommonModule, FormsModule, HeaderComponent],
  template: `
    <app-header></app-header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-slate-100">
      
      <div class="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            @if (authService.isAdmin()) {
              <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono">
                MODO ADMINISTRADOR GLOBAL
              </span>
            } @else {
              <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20 font-mono">
                MODO ANALISTA (FUENTES & REGLAS PRIVADAS)
              </span>
            }
          </div>
          <h1 class="text-2xl font-black text-white tracking-tight mt-1">Gestión de Fuentes & Reglas de Ingesta</h1>
          <p class="text-xs text-slate-400 mt-1">
            @if (authService.isAdmin()) {
              Las fuentes y reglas creadas por el Administrador son <b class="text-amber-300">GLOBALES</b> y alimentan directamente el Worker de scraping.
            } @else {
              Puedes consultar las fuentes globales y registrar tus propias fuentes y palabras clave <b class="text-sky-300">PRIVADAS</b>.
            }
          </p>
        </div>

        <!-- Selector de Filtro de Vista -->
        <div class="flex rounded-lg bg-slate-900 border border-slate-800 p-1 text-xs font-semibold">
          <button (click)="viewFilter.set('all')"
                  class="px-3 py-1.5 rounded-md transition"
                  [ngClass]="viewFilter() === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'">
            Todas ({{ sources().length }})
          </button>
          <button (click)="viewFilter.set('global')"
                  class="px-3 py-1.5 rounded-md transition"
                  [ngClass]="viewFilter() === 'global' ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-200'">
            Globales ({{ globalSources().length }})
          </button>
          <button (click)="viewFilter.set('private')"
                  class="px-3 py-1.5 rounded-md transition"
                  [ngClass]="viewFilter() === 'private' ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'">
            Mis Privadas ({{ privateSources().length }})
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        <!-- Bloque 1: Fuentes de Extracción Web -->
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span>🌐</span> Fuentes de Extracción
            </h2>
            <span class="text-xs font-mono text-sky-400">{{ filteredSources().length }} mostradas</span>
          </div>

          <!-- Formulario de creación de fuente (Admin crea Global, Analista crea Privada) -->
          <form (ngSubmit)="addSource()" class="flex flex-col sm:flex-row gap-2 pt-1">
            <input type="text" [(ngModel)]="newSourceName" name="sName" placeholder="Nombre (ej. El Economista)"
                   class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white flex-1 focus:outline-none focus:border-sky-500">
            <input type="url" [(ngModel)]="newSourceUrl" name="sUrl" placeholder="https://..."
                   class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white flex-1 focus:outline-none focus:border-sky-500">
            <button type="submit"
                    class="px-3 py-2 rounded-lg text-xs font-bold text-white transition whitespace-nowrap"
                    [ngClass]="authService.isAdmin() ? 'bg-amber-600 hover:bg-amber-500' : 'bg-sky-600 hover:bg-sky-500'">
              + Añadir {{ authService.isAdmin() ? 'Global' : 'Privada' }}
            </button>
          </form>

          <div class="divide-y divide-slate-800/80 max-h-96 overflow-y-auto space-y-1">
            @for (s of filteredSources(); track s.id) {
              <div class="py-3 flex items-center justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-white truncate">{{ s.name }}</span>
                    @if (s.userId == null) {
                      <span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono">
                        GLOBAL
                      </span>
                    } @else {
                      <span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20 font-mono">
                        PRIVADA
                      </span>
                    }
                  </div>
                  <span class="text-[11px] text-slate-400 font-mono truncate block">{{ s.urlOrigin }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-[10px] px-2 py-0.5 rounded font-mono bg-slate-800 text-emerald-400 border border-slate-700">
                    {{ s.sourceType }}
                  </span>
                  @if (canDeleteSource(s)) {
                    <button (click)="removeSource(s.id)" title="Eliminar"
                            class="text-xs text-rose-400 hover:text-rose-300 px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 transition">
                      &times;
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <div class="py-6 text-center text-xs text-slate-500">No hay fuentes en esta categoría</div>
            }
          </div>
        </div>

        <!-- Bloque 2: Palabras Clave de Pre-Filtrado Heurístico -->
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <span>🎯</span> Reglas de Pre-Filtrado
            </h2>
            <span class="text-xs font-mono text-sky-400">{{ filteredRules().length }} mostradas</span>
          </div>

          <!-- Formulario de creación de regla -->
          <form (ngSubmit)="addRule()" class="flex flex-col sm:flex-row gap-2 pt-1">
            <input type="text" [(ngModel)]="newKeyword" name="rKw" placeholder="Keyword (ej. ciberseguridad)"
                   class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 text-white flex-1 focus:outline-none focus:border-sky-500">
            <select [(ngModel)]="newCategory" name="rCat"
                    class="bg-slate-950 border border-slate-700 text-xs rounded-lg px-2 py-2 text-white focus:outline-none focus:border-sky-500">
              <option value="TECNOLOGIA">Tecnología</option>
              <option value="ECONOMIA">Economía</option>
              <option value="REGULATORIO">Regulatorio</option>
              <option value="OPERACIONES">Operaciones</option>
            </select>
            <button type="submit"
                    class="px-3 py-2 rounded-lg text-xs font-bold text-white transition whitespace-nowrap"
                    [ngClass]="authService.isAdmin() ? 'bg-amber-600 hover:bg-amber-500' : 'bg-sky-600 hover:bg-sky-500'">
              + Añadir {{ authService.isAdmin() ? 'Global' : 'Privada' }}
            </button>
          </form>

          <div class="divide-y divide-slate-800/80 max-h-96 overflow-y-auto space-y-1">
            @for (r of filteredRules(); track r.id) {
              <div class="py-3 flex items-center justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-white">{{ r.keyword }}</span>
                    @if (r.userId == null) {
                      <span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono">
                        GLOBAL
                      </span>
                    } @else {
                      <span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20 font-mono">
                        PRIVADA
                      </span>
                    }
                  </div>
                  <span class="text-[10px] text-slate-400 font-mono">Categoría: {{ r.category }} · Peso: {{ r.weight }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-[10px] px-2 py-0.5 rounded font-mono bg-slate-800 text-sky-400 border border-slate-700">
                    {{ r.category }}
                  </span>
                  @if (canDeleteRule(r)) {
                    <button (click)="removeRule(r.id)" title="Eliminar"
                            class="text-xs text-rose-400 hover:text-rose-300 px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 transition">
                      &times;
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <div class="py-6 text-center text-xs text-slate-500">No hay reglas en esta categoría</div>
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
  viewFilter = signal<'all' | 'global' | 'private'>('all');

  // Señales computadas para segmentar globales vs privadas
  globalSources = computed(() => this.sources().filter(s => s.userId == null));
  privateSources = computed(() => this.sources().filter(s => s.userId != null));

  globalRules = computed(() => this.rules().filter(r => r.userId == null));
  privateRules = computed(() => this.rules().filter(r => r.userId != null));

  // Este selector cambia la vista de los datos ya autorizados por Spring, sin volver a pedirlos al servidor.
  filteredSources = computed(() => {
    const f = this.viewFilter();
    if (f === 'global') return this.globalSources();
    if (f === 'private') return this.privateSources();
    return this.sources();
  });

  // El filtro visual es el mismo para ambos paneles y distingue entradas por la presencia de propietario.
  filteredRules = computed(() => {
    const f = this.viewFilter();
    if (f === 'global') return this.globalRules();
    if (f === 'private') return this.privateRules();
    return this.rules();
  });

  newSourceName = '';
  newSourceUrl = '';
  newKeyword = '';
  newCategory = 'TECNOLOGIA';

  ngOnInit(): void {
    this.loadData();
  }

  // Fuentes y reglas se actualizan de manera independiente. Spring devuelve lo visible para el usuario.
  loadData(): void {
    this.apiService.getSources().subscribe(data => this.sources.set(data));
    this.apiService.getRules().subscribe(data => this.rules.set(data));
  }

  // Oculta la acción de borrado si la fuente no es propia. El permiso se vuelve a comprobar en el backend.
  canDeleteSource(s: Source): boolean {
    if (this.authService.isAdmin()) return true;
    return s.userId === this.authService.currentUser()?.userId;
  }

  // Las reglas globales solo se pueden eliminar con rol de administrador.
  canDeleteRule(r: FilterRule): boolean {
    if (this.authService.isAdmin()) return true;
    return r.userId === this.authService.currentUser()?.userId;
  }

  // El formulario crea fuentes HTML con frecuencia nominal de 30 minutos. El worker actual usa su propio intervalo global.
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

  // Se mantiene el listado actual hasta que el servidor confirme la eliminación.
  removeSource(id: string): void {
    this.apiService.deleteSource(id).subscribe(() => this.loadData());
  }

  // La categoría y el peso se almacenan con la regla. Para el prefiltrado actual el worker solo usa el texto de la palabra clave.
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

  // La recarga recoge la lista completa que el backend autoriza tras la eliminación.
  removeRule(id: string): void {
    this.apiService.deleteRule(id).subscribe(() => this.loadData());
  }
}
