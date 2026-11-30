import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { HeaderComponent } from '../shared/header.component';
import { Capability, CatalogModel, ModelPriority, capabilityLabels, priorities, rankModels } from './model-ranking';

// La pantalla mantiene el catálogo, los filtros y la inspección del gráfico. La fórmula vive en rankModels.
@Component({
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, HeaderComponent, NgTemplateOutlet],
  templateUrl: './model-ranking.component.html',
  styleUrl: './model-ranking.component.css'
})
export class ModelRankingComponent {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalog = signal<CatalogModel[]>([]);
  readonly priority = signal<ModelPriority>('balanced');
  readonly capability = signal<Capability | ''>('');
  readonly unlimited = Infinity;
  readonly maxPrice = signal(this.unlimited);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly updatedAt = signal<number | null>(null);
  readonly priorities = priorities;
  readonly priorityOptions = Object.keys(priorities) as ModelPriority[];
  readonly capabilityLabels = capabilityLabels;
  readonly capabilityOptions = Object.keys(capabilityLabels) as Capability[];
  // Cambiar un filtro recalcula el gráfico en memoria. Refrescar el catálogo es la única operación que consulta OpenRouter.
  readonly ranking = computed(() => rankModels(this.catalog(), this.priority(), this.capability(), this.maxPrice()));
  readonly hoveredId = signal<string | null>(null);
  readonly focusedId = signal<string | null>(null);
  readonly selectedId = signal<string | null>(null);
  // El cursor tiene prioridad sobre el foco, la selección fijada y el primer modelo, en ese orden.
  // Buscar por ID en el top actual descarta automáticamente selecciones que quedan fuera tras filtrar.
  readonly inspectedModel = computed(() => {
    const models = this.ranking().top;
    return models.find(model => model.id === this.hoveredId()) ??
      models.find(model => model.id === this.focusedId()) ??
      models.find(model => model.id === this.selectedId()) ?? models.at(0);
  });

  constructor() {
    this.refresh();
  }

  // El mismo control fija el detalle en escritorio y lo abre debajo de la barra en pantallas estrechas.
  selectModel(id: string): void {
    this.selectedId.update(selected => selected === id ? null : id);
  }

  // Una sola solicitud por recarga. Si falla, se conserva el último catálogo válido y se muestra el aviso.
  refresh(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.http.get<{ data: CatalogModel[] }>('https://openrouter.ai/api/v1/models', {
      params: { output_modalities: 'all', sort: 'intelligence-high-to-low' }
    })
      .pipe(timeout(15000), takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          // Para publicar un ranking nuevo debe haber benchmark en alguna entrada del catálogo.
          if (!Array.isArray(response?.data) || !response.data.some(model =>
            typeof model.benchmarks?.artificial_analysis?.intelligence_index === 'number'
          )) {
            this.error.set('OpenRouter no devolvió las mediciones de potencia necesarias para el ranking.');
            return;
          }
          this.catalog.set(response.data);
          this.updatedAt.set(Date.now());
        },
        error: () => this.error.set('No se pudo consultar OpenRouter. Puedes volver a intentarlo.')
      });
  }
}
