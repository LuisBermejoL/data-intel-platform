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
}

export interface Source {
  id: string;
  name: string;
  urlOrigin: string;
  sourceType: 'API' | 'RSS' | 'SCRAPING_HTML';
  pollFrequencyMinutes: number;
  isActive: boolean;
  createdAt: string;
}
