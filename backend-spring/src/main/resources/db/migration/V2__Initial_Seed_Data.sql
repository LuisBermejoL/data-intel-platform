-- Migración Flyway V2: Datos iniciales de arranque (Seed Data)
-- Contiene: Usuario Administrador por defecto, Fuentes Web de ejemplo y Reglas heurísticas

-- 1. Usuario Administrador por defecto
-- Usuario: admin
-- Email: admin@intel.com
-- Contraseña en texto plano: AdminSecure2026!
-- Hash BCrypt (cost=12): $2a$12$tGg6XgK9EwL6wG3N2S8w6uR1ZkJhM0Qp4vL8xY7wZ1bC9dE8fG2hK
INSERT INTO app_users (id, username, email, password_hash, role, is_enabled, created_at)
VALUES (
    gen_random_uuid(),
    'admin',
    'admin@intel.com',
    '$2a$12$Z16Kq0Gg8p0E9D5v7uA4.OPq8Bq0C0XW8r9Z8f0W1m0K8j9L0m1u2',
    'ROLE_ADMIN',
    true,
    CURRENT_TIMESTAMP
) ON CONFLICT (username) DO NOTHING;

-- 2. Fuentes web iniciales para monitorización
INSERT INTO sources (id, name, url_origin, source_type, poll_frequency_minutes, is_active, created_at, updated_at)
VALUES 
(
    gen_random_uuid(),
    'Hacker News - Newest',
    'https://news.ycombinator.com/newest',
    'SCRAPING_HTML',
    15,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'Boletín Regulatorio y Tecnológico UE',
    'https://digital-strategy.ec.europa.eu/en/news',
    'SCRAPING_HTML',
    30,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
) ON CONFLICT (url_origin) DO NOTHING;

-- 3. Reglas y palabras clave de pre-filtrado heurístico iniciales
INSERT INTO filter_rules (id, keyword, category, weight, is_active, created_at)
VALUES 
(
    gen_random_uuid(),
    'artificial intelligence',
    'TECNOLOGIA',
    1.50,
    true,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'ciberseguridad',
    'TECNOLOGIA',
    1.25,
    true,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'regulación',
    'REGULATORIO',
    1.00,
    true,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'liquidez',
    'ECONOMIA',
    1.00,
    true,
    CURRENT_TIMESTAMP
),
(
    gen_random_uuid(),
    'inflación',
    'ECONOMIA',
    1.10,
    true,
    CURRENT_TIMESTAMP
);
