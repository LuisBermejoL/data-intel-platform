/** Identidad y token que Angular conserva para reconstruir la sesión tras una recarga. */
export interface UserSession {
  userId: string;
  username: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  token: string;
}

/** Credenciales del formulario de entrada que consume el endpoint público de autenticación. */
export interface LoginRequest {
  username: string;
  password: string;
}

/** Datos del alta pública. Spring decide el rol y emite el token si el alta se completa. */
export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

/** Contrato de respuesta compartido por login y registro. tokenType identifica el esquema Bearer. */
export interface AuthResponse {
  token: string;
  tokenType: string;
  userId: string;
  username: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
}

/** Documento ya analizado, con la URL de origen y metadatos opcionales que consume el Explorador. */
export interface ProcessedRecord {
  id: string;
  title: string;
  summary: string;
  category: 'TECNOLOGIA' | 'ECONOMIA' | 'REGULATORIO' | 'OPERACIONES' | 'OTRO';
  relevanceScore: number;
  detectedKeywords: string[];
  metadataJson: {
    entidades?: string[];
    sentimiento?: 'POSITIVO' | 'NEUTRO' | 'NEGATIVO';
    groqTokensUsed?: number;
    inferenceLatencyMs?: number;
    [key: string]: any;
  };
  sourceUrl: string;
  processedAt: string;
}

/** Página serializada por Spring Data. number es el índice de página empezando en cero. */
export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

/** Fila del agregado SQL. avg_score conserva el alias que usa PostgreSQL al calcular la media. */
export interface CategoryMetric {
  category: string;
  count: number;
  avg_score: number;
}

/** Regla de monitorización. Un userId nulo identifica una regla global. */
export interface FilterRule {
  id: string;
  keyword: string;
  category: string;
  weight: number;
  isActive: boolean;
  userId?: string | null;
}

/** URL configurada para la ingesta y sus metadatos de tipo, frecuencia y propietario. */
export interface Source {
  id: string;
  name: string;
  urlOrigin: string;
  sourceType: 'API' | 'RSS' | 'SCRAPING_HTML';
  pollFrequencyMinutes: number;
  isActive: boolean;
  userId?: string | null;
  createdAt: string;
}

/** Telemetría de PostgreSQL. Los tamaños llegan formateados por el servidor y las tuplas son contadores. */
export interface DatabaseStats {
  databaseSize: string;
  activeConnections: number;
  postgresVersion: string;
  tables: Array<{
    table_name: string;
    live_tuples: number;
    dead_tuples: number;
    total_size: string;
    data_size: string;
    index_size: string;
  }>;
}

/** Representación administrativa de una cuenta. Incluye estado y permisos, sin datos de contraseña. */
export interface ManagedUser {
  id: string;
  username: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  isEnabled: boolean;
  createdAt: string;
}

/** El administrador indica una contraseña inicial y el rol que tendrá la nueva cuenta. */
export interface AdminCreateUserRequest {
  username: string;
  email: string;
  password: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  isEnabled?: boolean;
}

/** Actualiza identidad, rol y estado. La contraseña se envía solo cuando se quiere establecer otra. */
export interface AdminUpdateUserRequest {
  username: string;
  email: string;
  password?: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  isEnabled?: boolean;
}
