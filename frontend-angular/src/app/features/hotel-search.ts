import { priceReference } from './hotel-price-references';

/** Destino de Open-Meteo o del listado inicial. El centro elegido sirve para medir todas las distancias. */
export interface Destination {
  id: number;
  name: string;
  country?: string;
  country_code?: string;
  admin1?: string;
  feature_code?: string;
  timezone?: string;
  latitude: number;
  longitude: number;
  centerName?: string;
}

// Los IDs coinciden con las copias locales y las referencias de precio. Algunas ciudades usan un punto turístico como centro.
export const popularDestinations: Destination[] = [
  { id: 3169070, name: 'Roma', country: 'Italia', latitude: 41.8986, longitude: 12.4769, centerName: 'el Panteón' },
  { id: 3117735, name: 'Madrid', country: 'España', latitude: 40.4169, longitude: -3.7035, centerName: 'la Puerta del Sol' },
  { id: 3128760, name: 'Barcelona', country: 'España', latitude: 41.387, longitude: 2.1701, centerName: 'la plaza de Cataluña' },
  { id: 2988507, name: 'París', country: 'Francia', latitude: 48.8534, longitude: 2.3488 },
  { id: 2643743, name: 'Londres', country: 'Reino Unido', latitude: 51.5085, longitude: -0.1257 },
  { id: 2267057, name: 'Lisboa', country: 'Portugal', latitude: 38.7139, longitude: -9.1394 }
];

export type HotelPriority = 'value' | 'budget' | 'quality' | 'distance';
export type Amenity = 'any' | 'wifi' | 'accessible' | 'pets';

export const hotelPriorities: Record<HotelPriority, string> = {
  value: 'Mejor calidad-precio',
  budget: 'Lo más económico',
  quality: 'La mejor calidad',
  distance: 'Lo más céntrico'
};

/** Overpass da coordenadas a los nodos y un centro calculado a vías y relaciones. Las copias locales admiten la misma forma. */
export interface OverpassHotel {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** Copia de los filtros al pulsar Filtrar. Cambiar el formulario no modifica los resultados ya mostrados. */
export interface TravelSearch {
  city: Destination;
  checkin: string;
  checkout: string;
  adults: number;
  stars: number;
  radius: number;
  amenity: Amenity;
  priority: HotelPriority;
  maxNightly: number | null;
}

const globalOverpass = 'https://overpass.private.coffee/api/interpreter';
const northAmerica = new Set(['CA', 'GL', 'MX', 'US']);
const southAmerica = new Set(['AR', 'BO', 'BR', 'CL', 'CO', 'EC', 'FK', 'GF', 'GY', 'PE', 'PY', 'SR', 'UY', 'VE']);

// Se prefiere el servidor regional correspondiente y se conserva una alternativa global.
export function overpassEndpoints(destination: Destination): string[] {
  const timezoneRegion = destination.timezone?.split('/')[0];
  const country = destination.country_code ?? '';
  let path: string;
  if (popularDestinations.some(city => city.id === destination.id) || timezoneRegion === 'Europe') {
    path = 'api';
  } else if (timezoneRegion === 'America') {
    path = northAmerica.has(country) ? 'api-na' : southAmerica.has(country) ? 'api-sa' : 'api-ca';
  } else if (timezoneRegion === 'Asia') {
    path = 'api-as';
  } else if (timezoneRegion === 'Africa') {
    path = 'api-af';
  } else if (timezoneRegion === 'Australia' || timezoneRegion === 'Pacific') {
    path = 'api-oc';
  } else {
    return [globalOverpass];
  }
  return [`https://ovp.dresel.systems/${path}/interpreter`, globalOverpass];
}

// Un rectángulo acota la consulta. El filtro local calcula el círculo exacto.
// Cerca de los polos o de la línea internacional de cambio de fecha se usa directamente la consulta circular.
export function overpassHotelQuery(city: Destination, radius: number): string {
  const latitudeSpan = radius / 110;
  const maxLatitude = Math.abs(city.latitude) + latitudeSpan;
  const longitudeSpan = radius / (110 * Math.cos(maxLatitude * Math.PI / 180));
  if (maxLatitude < 85 && Math.abs(city.longitude) + longitudeSpan < 180) {
    const bounds = [city.latitude - latitudeSpan, city.longitude - longitudeSpan,
      city.latitude + latitudeSpan, city.longitude + longitudeSpan].map(value => value.toFixed(6)).join(',');
    return `[out:json][timeout:7];nwr[tourism=hotel][name](${bounds});out tags center;`;
  }
  return `[out:json][timeout:7];nwr(around:${radius * 1000},${city.latitude},${city.longitude})[tourism=hotel][name];out center;`;
}

// La fórmula de Haversine devuelve kilómetros en línea recta sobre la superficie terrestre.
function distanceKm(destination: Destination, lat: number, lon: number): number {
  const radians = Math.PI / 180;
  const latitude = destination.latitude * radians;
  const hotelLatitude = lat * radians;
  const longitudeDifference = (lon - destination.longitude) * radians;
  const halfChord = Math.sin((hotelLatitude - latitude) / 2) ** 2 +
    Math.cos(latitude) * Math.cos(hotelLatitude) * Math.sin(longitudeDifference / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, halfChord)));
}

// El enlace lleva los filtros de estancia y el nombre del hotel, si existe. Las tarifas reales se consultan en el portal.
export function bookingUrl(search: TravelSearch, hotelName?: string): string {
  const url = new URL('https://www.booking.com/searchresults.es.html');
  const destination = [hotelName, search.city.name, search.city.country].filter(Boolean).join(', ');
  url.searchParams.set('ss', destination);
  url.searchParams.set('group_adults', String(search.adults));
  url.searchParams.set('group_children', '0');
  url.searchParams.set('no_rooms', '1');
  url.searchParams.set('selected_currency', 'EUR');
  if (search.checkin && search.checkout) {
    url.searchParams.set('checkin', search.checkin);
    url.searchParams.set('checkout', search.checkout);
  }
  return url.href;
}

/** Normaliza hoteles del mapa, aplica los filtros, incorpora referencias y ordena el conjunto para mostrarlo. */
export function rankHotels(elements: OverpassHotel[], search: TravelSearch) {
  const options = elements.flatMap(element => {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    const name = (tags['name:es'] || tags['name'] || '').trim();
    if (!name || lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    const distance = distanceKm(search.city, lat, lon);
    // Las estrellas desconocidas siguen como null. Las variantes con sufijo S o + se agrupan con su categoría principal.
    const starTag = (tags['stars'] ?? '').trim();
    const stars = /^[1-5](?:\s*[+S])?$/i.test(starTag) ? Number(starTag[0]) : null;
    const amenities = {
      wifi: tags['internet_access'] === 'wlan' || tags['wifi'] === 'yes',
      accessible: tags['wheelchair'] === 'yes',
      pets: tags['dog'] === 'yes' || tags['pets'] === 'yes'
    };
    if (distance > search.radius || (search.stars && search.stars !== stars) ||
        (search.amenity !== 'any' && !amenities[search.amenity])) return [];

    const reference = priceReference(search.city.id, tags['name'] || name, stars, search.city.country_code);
    const id = `${element.type}/${element.id}`;
    const address = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    const midpoint = reference ? (reference.range[0] + reference.range[1]) / 2 : null;
    return [{
      id, name, address, distance, stars, amenities, reference, midpoint,
      mapUrl: 'https://www.openstreetmap.org/' + id,
      bookingUrl: bookingUrl(search, name)
    }];
  });
  const noReference = options.filter(hotel => !hotel.reference).length;
  // Un rango puede encajar si empieza como máximo en el presupuesto. Las entradas sin referencia se cuentan aparte.
  const budget = search.maxNightly;
  const filtered = budget === null ? options : options.filter(hotel =>
    hotel.reference && hotel.reference.range[0] <= budget
  );
  const lowest = Math.min(...filtered.map(hotel => hotel.midpoint ?? Infinity));
  const byDistance = (first: typeof options[number], second: typeof options[number]) =>
    first.distance - second.distance || first.name.localeCompare(second.name);
  const byQuality = (first: typeof options[number], second: typeof options[number]) =>
    (second.stars ?? 0) - (first.stars ?? 0) ||
    (second.reference?.guestRating ?? 0) - (first.reference?.guestRating ?? 0) || byDistance(first, second);
  const byPrice = (first: typeof options[number], second: typeof options[number]) =>
    (first.midpoint ?? Infinity) - (second.midpoint ?? Infinity) || byDistance(first, second);
  // Calidad-precio pondera estrellas, cercanía y coste relativo usando el punto medio de cada rango.
  const value = (hotel: typeof options[number]) => hotel.midpoint === null ? -1 :
    0.40 * (hotel.stars ?? 0) / 5 + 0.25 * (1 - hotel.distance / search.radius) + 0.35 * lowest / hotel.midpoint;
  const hotels = filtered.sort((first, second) => {
    switch (search.priority) {
      case 'quality': return byQuality(first, second);
      case 'budget': return byPrice(first, second);
      case 'distance': return byDistance(first, second);
      case 'value': return value(second) - value(first) || byQuality(first, second);
    }
  });
  return { hotels, noReference, bookingUrl: bookingUrl(search) };
}
