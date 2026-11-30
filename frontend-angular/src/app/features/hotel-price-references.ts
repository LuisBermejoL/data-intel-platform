// Los límites son referencias nocturnas para una habitación con dos adultos, publicadas en las fuentes enlazadas.
type Range = readonly [low: number, high: number];
type PriceCategory = 'all' | 'upToThree' | 'four' | 'five';

interface CityReference {
  source: string;
  observedOn: string;
  ranges: Record<PriceCategory, Range>;
}

interface HotelReference {
  source: string;
  observedOn: string;
  range: Range;
  guestRating?: number;
}

// Ranges of monthly reference prices for one room and two adults, in EUR.
const cityReferences: Record<number, CityReference> = {
  3169070: {
    source: 'https://stayversus.com/en/italy/rome/prices/', observedOn: '2026-11-13',
    ranges: { all: [121, 237], upToThree: [98, 203], four: [130, 286], five: [416, 786] }
  },
  3117735: {
    source: 'https://stayversus.com/es/spain/madrid/prices/', observedOn: '2026-10-22',
    ranges: { all: [119, 190], upToThree: [83, 144], four: [133, 220], five: [223, 327] }
  },
  3128760: {
    source: 'https://stayversus.com/en/spain/barcelona/prices/', observedOn: '2026-11-13',
    ranges: { all: [112, 214], upToThree: [91, 188], four: [124, 246], five: [263, 405] }
  },
  2988507: {
    source: 'https://stayversus.com/en/france/paris/prices/', observedOn: '2026-11-13',
    ranges: { all: [149, 273], upToThree: [121, 218], four: [174, 331], five: [457, 732] }
  },
  2643743: {
    source: 'https://stayversus.com/en/united-kingdom/london/prices/', observedOn: '2026-11-13',
    ranges: { all: [125, 211], upToThree: [92, 157], four: [154, 284], five: [312, 482] }
  },
  2267057: {
    source: 'https://stayversus.com/en/portugal/lisbon/prices/', observedOn: '2026-11-13',
    ranges: { all: [94, 173], upToThree: [80, 143], four: [111, 203], five: [189, 352] }
  },
  3176959: {
    source: 'https://stayversus.com/en/italy/florence/prices/', observedOn: '2026-11-13',
    ranges: { all: [113, 248], upToThree: [102, 230], four: [125, 289], five: [235, 496] }
  },
  3164603: {
    source: 'https://stayversus.com/en/italy/venice/prices/', observedOn: '2026-11-13',
    ranges: { all: [112, 243], upToThree: [102, 224], four: [148, 337], five: [479, 897] }
  }
};

// Eurostat, prc_ppp_ind_1, A0111, PLI_EU27_2020, 2025. Open-Meteo usa GR para Grecia.
const countryPriceIndex: Readonly<Record<string, number | undefined>> = {
  AL: 53.3, AT: 116.8, BA: 59.2, BE: 116.9, BG: 55.7, CH: 163.1,
  CY: 85.2, CZ: 69.5, DE: 108.4, DK: 142, EE: 88.2, ES: 85.4,
  FI: 121.7, FR: 116, GR: 86.1, HR: 89.6, HU: 82.4, IE: 118.1,
  IS: 173.2, IT: 110.8, LT: 82.6, LU: 118.9, LV: 87.4, ME: 66.6,
  MK: 48.3, MT: 91.4, NL: 119.9, NO: 139.7, PL: 80.5, PT: 73.6,
  RO: 59.4, RS: 65.5, SE: 123.4, SI: 86.6, SK: 84.6, TR: 78.3
};

// Una ciudad de referencia por país. El índice compara precios de restaurantes y alojamiento,
// así que el resultado es una extrapolación aproximada, incluso dentro de un mismo país.
const priceAnchors = [
  { id: 3117735, country: 'ES' }, // Madrid
  { id: 3169070, country: 'IT' }, // Roma
  { id: 2988507, country: 'FR' }, // París
  { id: 2267057, country: 'PT' }  // Lisboa
].map(({ id, country }) => ({ ranges: cityReferences[id].ranges, index: countryPriceIndex[country]! }));
const eurostatSource =
  'https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Comparative_price_levels_of_consumer_goods_and_services';

function estimateCountryRange(countryCode: string | undefined, category: PriceCategory): Range | null {
  const index = countryCode ? countryPriceIndex[countryCode.toUpperCase()] : undefined;
  if (!index) return null;

  // Se extrapola cada extremo y se toma su media. Redondear hacia fuera a decenas
  // evita dar a la aproximación la precisión de un precio observado.
  const averageAt = (endpoint: 0 | 1) => priceAnchors.reduce((sum, anchor) =>
    sum + anchor.ranges[category][endpoint] * index / anchor.index, 0) / priceAnchors.length;
  return [Math.floor(averageAt(0) / 10) * 10, Math.ceil(averageAt(1) / 10) * 10];
}

// Solo los hoteles verificados tienen datos propios. La clave combina el ID de ciudad y un nombre normalizado.
const hotelReferences: Record<number, Record<string, HotelReference>> = {
  3169070: {
    'chapter roma': {
      source: 'https://stayversus.com/en/hotel/chapter-roma-rome/', observedOn: '2026-11-12', range: [205, 578], guestRating: 9.4
    },
    'colonna palace': {
      source: 'https://stayversus.com/en/hotel/colonna-palace-hotel-rome/', observedOn: '2026-11-11', range: [181, 286], guestRating: 8.7
    },
    'delle nazioni': {
      source: 'https://stayversus.com/en/hotel/hotel-delle-nazioni-rome/prices/', observedOn: '2026-10-21', range: [227, 535]
    },
    'locanda cairoli': {
      source: 'https://stayversus.com/en/hotel/hotel-locanda-cairoli-rome/', observedOn: '2026-11-12', range: [155, 253], guestRating: 8.3
    }
  }
};

// Permite unir la fuente de precios y el mapa pese a tildes, puntuación o el prefijo/sufijo Hotel.
function normalizeHotelName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')
    .trim().replace(/^hotel /, '').replace(/ hotel$/, '');
}

// Prioridad de referencia: hotel, ciudad y, si existe índice, estimación por país.
export function priceReference(cityId: number, hotelName: string, stars: number | null, countryCode?: string) {
  const hotel = hotelReferences[cityId]?.[normalizeHotelName(hotelName)];
  const city = cityReferences[cityId];
  if (hotel) {
    return { ...hotel, sourceLabel: 'StayVersus', scope: 'hotel' as const, label: 'Referencia de este hotel' };
  }

  const category: PriceCategory = stars === null ? 'all' : stars === 5 ? 'five' : stars === 4 ? 'four' : 'upToThree';
  if (city) {
    const label = stars === null ? 'Referencia general de la ciudad'
      : stars <= 3 ? 'Hasta 3 estrellas en la ciudad' : `${stars} estrellas en la ciudad`;
    return { range: city.ranges[category], source: city.source, sourceLabel: 'StayVersus',
      observedOn: city.observedOn, scope: stars === null ? 'city' as const : 'category' as const, label, guestRating: undefined };
  }

  const range = estimateCountryRange(countryCode, category);
  if (!range) return null;
  const categoryLabel = stars === null ? '' : stars <= 3 ? ' · hasta 3 estrellas' : ` · ${stars} estrellas`;
  return { range, source: eurostatSource, sourceLabel: 'Índice Eurostat', observedOn: '2025',
    scope: 'country' as const, label: 'Estimación por país' + categoryLabel, guestRating: undefined };
}
