-- Migración Flyway V3: Soporte Multi-Tenant para Reglas y Fuentes por Usuario
-- Reglas/Fuentes con user_id NULL son GLOBALES (visibles por todos y consumidas por el Worker de Python).
-- Reglas/Fuentes con user_id asignado son PRIVADAS del usuario que las creó.

ALTER TABLE sources ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES app_users(id) ON DELETE CASCADE;
ALTER TABLE filter_rules ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES app_users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_sources_user_id ON sources(user_id);
CREATE INDEX IF NOT EXISTS idx_filter_rules_user_id ON filter_rules(user_id);
