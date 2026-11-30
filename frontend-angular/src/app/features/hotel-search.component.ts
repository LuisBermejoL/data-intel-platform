import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { EMPTY, Observable, catchError, finalize, first, map, merge, of, switchMap, throwError, timeout, timer } from 'rxjs';
import { HeaderComponent } from '../shared/header.component';
import {
  Amenity, Destination, HotelPriority, OverpassHotel, TravelSearch,
  bookingUrl, hotelPriorities, overpassEndpoints, overpassHotelQuery, popularDestinations, rankHotels
} from './hotel-search';

// La fecha identifica una copia local. El radio indica hasta dónde se puede aprovechar ese conjunto sin otra consulta.
interface HotelDirectory {
  radius: number;
  date?: string;
  elements: OverpassHotel[];
}

@Component({
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe, FormsModule, HeaderComponent],
  templateUrl: './hotel-search.component.html'
})
export class HotelSearchComponent {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cityMatches = signal<Destination[]>([]);
  private readonly hotelCache = new Map<number, HotelDirectory>();
  private readonly pageSize = 20;
  readonly destination = signal<Destination | null>(null);
  // Se combinan los destinos rápidos y los encontrados por geocodificación, conservando la selección al buscar otra ciudad.
  readonly destinations = computed(() => {
    const cities = new Map(popularDestinations.map(city => [city.id, city]));
    const selected = this.destination();
    if (selected) cities.set(selected.id, selected);
    for (const city of this.cityMatches()) {
      if (!cities.has(city.id)) cities.set(city.id, city);
    }
    return [...cities.values()];
  });
  readonly cityLoading = signal(false);
  readonly cityMessage = signal('');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly fallbackBookingUrl = signal<string | null>(null);
  readonly results = signal<{
    search: TravelSearch;
    ranking: ReturnType<typeof rankHotels>;
    directoryDate?: string;
    coveredRadius: number;
  } | null>(null);
  readonly visibleCount = signal(this.pageSize);
  readonly starOptions = [1, 2, 3, 4, 5];
  readonly guestOptions = [1, 2, 3, 4, 5, 6];
  readonly priorities = hotelPriorities;
  readonly priorityOptions = Object.keys(hotelPriorities) as HotelPriority[];
  readonly today = new Date().toLocaleDateString('sv-SE');
  checkin = '';
  checkout = '';
  adults = 2;
  stars = 0;
  radius = 3;
  amenity: Amenity = 'any';
  priority: HotelPriority = 'value';
  maxNightly: number | null = null;

  readonly visibleHotels = computed(() => this.results()?.ranking.hotels.slice(0, this.visibleCount()) ?? []);

  // Buscar una ciudad solo actualiza las opciones del desplegable. Los hoteles se piden al pulsar Filtrar.
  findCities(query: string): void {
    if (query.trim().length < 2 || this.cityLoading()) return;
    this.cityLoading.set(true);
    this.cityMessage.set('');
    this.cityMatches.set([]);
    this.http.get<{ results?: Destination[] }>('https://geocoding-api.open-meteo.com/v1/search', {
      params: { name: query.trim(), language: 'es', count: 20 }
    }).pipe(timeout(12000), takeUntilDestroyed(this.destroyRef), finalize(() => this.cityLoading.set(false)))
      .subscribe({
        next: response => {
          const matches = (response.results ?? []).filter(city =>
            city.feature_code?.startsWith('PPL') && Number.isFinite(city.latitude) && Math.abs(city.latitude) <= 90 &&
            Number.isFinite(city.longitude) && Math.abs(city.longitude) <= 180
          );
          this.cityMatches.set(matches);
          this.cityMessage.set(matches.length ? 'Elige una de las coincidencias en el desplegable de destino.' : 'No se encontraron destinos.');
        },
        error: () => this.cityMessage.set('No se pudo buscar la ciudad. Vuelve a intentarlo.')
      });
  }

  // Valida el formulario antes de consultar el directorio. Si ya hay cobertura local, aplica los filtros sin otra petición.
  filter(): void {
    if (this.loading()) return;
    this.fallbackBookingUrl.set(null);
    const city = this.destination();
    if (!city) {
      this.error.set('Elige una ciudad.');
      return;
    }
    if ((this.checkin || this.checkout) && (!this.checkin || !this.checkout || this.checkin < this.today || this.checkout <= this.checkin)) {
      this.error.set('Introduce ambas fechas o déjalas en blanco. La salida debe ser posterior a la entrada.');
      return;
    }
    if (this.maxNightly !== null && this.maxNightly <= 0) {
      this.error.set('Si indicas un presupuesto, introduce un importe mayor que cero.');
      return;
    }
    // Se conservan los valores aplicados aunque el usuario edite el formulario mientras espera la respuesta.
    const search: TravelSearch = {
      city, checkin: this.checkin, checkout: this.checkout, adults: this.adults,
      stars: this.stars, radius: this.radius, amenity: this.amenity,
      priority: this.priority, maxNightly: this.maxNightly
    };
    this.error.set('');
    this.results.set(null);
    this.visibleCount.set(this.pageSize);
    const cached = this.hotelCache.get(city.id);
    if (cached && cached.radius >= search.radius) {
      this.showResults(search, cached);
      return;
    }
    this.loading.set(true);
    this.loadDirectory(search).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: directory => this.showResults(search, directory),
        error: () => {
          this.error.set('No se pudo consultar el directorio de hoteles en línea. Puedes consultar este destino en Booking.com.');
          this.fallbackBookingUrl.set(bookingUrl(search));
        }
      });
  }

  // La misma copia sirve para radios más pequeños. Si la cobertura es parcial, el listado se acota a ese límite.
  private showResults(search: TravelSearch, directory: HotelDirectory): void {
    this.hotelCache.set(search.city.id, directory);
    const coveredRadius = Math.min(directory.radius, search.radius);
    this.results.set({
      search, directoryDate: directory.date, coveredRadius,
      ranking: rankHotels(directory.elements, { ...search, radius: coveredRadius })
    });
  }

  // Los destinos habituales usan su copia local. Para una copia incompleta se intenta ampliar la cobertura en línea.
  private loadDirectory(search: TravelSearch): Observable<HotelDirectory> {
    if (!popularDestinations.some(city => city.id === search.city.id)) {
      return this.loadOverpass(search);
    }
    return this.http.get<HotelDirectory>(`/hotel-data/${search.city.id}.json`).pipe(
      timeout(1500),
      map(directory => {
        if (!directory?.date || !Array.isArray(directory.elements) || !Number.isFinite(directory.radius) || directory.radius <= 0) {
          throw new Error('Copia local incompleta');
        }
        return directory;
      }),
      catchError(() => of(null)),
      switchMap(directory => {
        if (directory && directory.radius >= search.radius) return of(directory);
        return this.loadOverpass(search).pipe(catchError(error => directory ? of(directory) : throwError(() => error)));
      })
    );
  }

  // Una alternativa empieza tras un intervalo breve. Solo se conserva la primera respuesta válida y la espera total es limitada.
  private loadOverpass(search: TravelSearch): Observable<HotelDirectory> {
    const city = search.city;
    const query = encodeURIComponent(overpassHotelQuery(city, search.radius));
    const request = (endpoint: string) => this.http
      .get<{ elements?: OverpassHotel[]; remark?: string }>(`${endpoint}?data=${query}`)
      .pipe(map(response => {
        if (response?.remark || !Array.isArray(response?.elements)) throw new Error('Respuesta incompleta de Overpass');
        return { elements: response.elements, radius: search.radius };
      }), catchError(() => EMPTY));
    const [primary, fallback] = overpassEndpoints(city);
    const responses = fallback
      ? merge(request(primary), timer(1500).pipe(switchMap(() => request(fallback))))
      : request(primary);
    return responses.pipe(first(), timeout(8500));
  }

  // La paginación revela más hoteles ya filtrados, sin consultar de nuevo el mapa.
  showMore(): void {
    this.visibleCount.update(count => count + this.pageSize);
  }
}
