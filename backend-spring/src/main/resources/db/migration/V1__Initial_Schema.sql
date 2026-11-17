-- Migración Inicial Flyway V1: Esquema Físico y Extensiones Criptográficas
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabla de Fuentes Web
CREATE TABLE sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    url_origin TEXT NOT NULL UNIQUE,
    source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('API', 'RSS', 'SCRAPING_HTML')),
    poll_frequency_minutes INT DEFAULT 30 CHECK (poll_frequency_minutes >= 5),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- 2. Tabla de Reglas de Filtrado Heurístico
CREATE TABLE filter_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    keyword VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    weight NUMERIC(3,2) DEFAULT 1.00 CHECK (weight >= 0.00),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX idx_filter_rules_active ON filter_rules(is_active);

-- 3. Tabla de Contenido en Bruto (Deduplicación SHA-256)
CREATE TABLE raw_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    raw_content TEXT NOT NULL,
    content_hash VARCHAR(64) NOT NULL UNIQUE,
    retrieved_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX idx_raw_items_source_id ON raw_items(source_id);
CREATE INDEX idx_raw_items_hash ON raw_items(content_hash);

-- 4. Tabla de Registros Procesados con TSVECTOR e Índice GIN
CREATE TABLE processed_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_item_id UUID NOT NULL REFERENCES raw_items(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    detected_keywords TEXT[] NOT NULL DEFAULT '{}',
    category VARCHAR(50) NOT NULL CHECK (category IN ('TECNOLOGIA', 'ECONOMIA', 'REGULATORIO', 'OPERACIONES', 'OTRO')),
    relevance_score NUMERIC(5,2) NOT NULL CHECK (relevance_score BETWEEN 0.00 AND 100.00),
    metadata_json JSONB DEFAULT '{}'::jsonb NOT NULL,
    search_vector TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('spanish', coalesce(title, '') || ' ' || coalesce(summary, ''))
    ) STORED,
    processed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX idx_processed_category ON processed_records(category);
CREATE INDEX idx_processed_relevance ON processed_records(relevance_score DESC);
CREATE INDEX idx_processed_search ON processed_records USING GIN(search_vector);
CREATE INDEX idx_processed_metadata ON processed_records USING GIN(metadata_json);

-- 5. Tabla de Usuarios y Seguridad RBAC
CREATE TABLE app_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('ROLE_ADMIN', 'ROLE_ANALYST')),
    is_enabled BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX idx_users_username ON app_users(username);
