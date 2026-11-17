export interface UserSession {
  userId: string;
  username: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  token: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  userId: string;
  username: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
}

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

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface CategoryMetric {
  category: string;
  count: number;
  avg_score: number;
}

export interface FilterRule {
  id: string;
  keyword: string;
  category: string;
  weight: number;
  isActive: boolean;
  userId?: string | null;
}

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

export interface ManagedUser {
  id: string;
  username: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  isEnabled: boolean;
  createdAt: string;
}

export interface AdminCreateUserRequest {
  username: string;
  email: string;
  password: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  isEnabled?: boolean;
}

export interface AdminUpdateUserRequest {
  username: string;
  email: string;
  password?: string;
  role: 'ROLE_ADMIN' | 'ROLE_ANALYST';
  isEnabled?: boolean;
}
