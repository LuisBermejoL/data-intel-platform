# Data Intel Platform

### Plataforma Distribuida de Extracción Web Heurística, Inferencia NLP con LLM y Analítica Empresarial

Sistema de inteligencia operativa distribuido diseñado para la monitorización continua de fuentes web no estructuradas (noticias, boletines regulatorios, APIs y feeds RSS), deduplicación criptográfica, inferencia semántica ultrarrápida con LLM (**Groq Cloud LPU**) y visualización analítica con latencias de búsqueda Full-Text sub-100ms.

---

## 🏛️ Arquitectura del Sistema y Funcionamiento por Módulos

El ecosistema está desacoplado en cuatro servicios autónomos orquestados mediante contenedores y redes segmentadas:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FUENTES WEB EXTERNAS                            │
│           (Portales HTML, Noticias, Boletines RSS, APIs JSON)          │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ HTTPS / TLS
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   WORKER INGESTA & NLP (Python 3.12+)                  │
│  - Descarga controlada (User-Agent rotativo, prevención SSRF)          │
│  - Deduplicación local SHA-256 (`content_hash`)                        │
│  - Pre-filtrado Heurístico (Regex en memoria a coste cero de LLM)      │
│  - Inferencia LLM estructurada (Groq LPU API + Tenacity + Pydantic)    │
└─────────────────┬───────────────────────────────────▲──────────────────┘
                  │                                   │
   POST /internal/ingest (Payload)    GET /internal/rules (Config)
   [Cabecera: X-Service-Token]        [Cabecera: X-Service-Token]
                  │                                   │
                  ▼                                   │
┌────────────────────────────────────────────────────────────────────────┐
│                  CORE TRANSACCIONAL (Spring Boot 3.3+)                 │
│  - Filtros de Autenticación (InternalServiceFilter & JwtFilter)        │
│  - Validación estricta DTO / Bean Validation                           │
│  - Lógica transaccional ACID / Migraciones Flyway                      │
│  - API REST protegida por RBAC (Admin, Analyst, Worker)                │
└──────────────────┬──────────────────────────────────▲──────────────────┘
                   │                                  │
          JDBC Connection Pool                        │ REST API (JSON)
          (HikariCP, TLS 1.3)                         │ Bearer JWT (HS512)
                   │                                  │
                   ▼                                  │
┌───────────────────────────────────┐    ┌───────────────────────────────┐
│       POSTGRESQL 16 / 17          │    │    FRONTEND SPA (Angular 18+) │
│ - Schemas relacionales            │    │ - Dashboard de métricas       │
│ - Índices GIN (Full-Text & JSONB) │    │ - Explorador con búsqueda GIN │
│ - Regla de Aislamiento: Solo      │    │ - Gestor de Reglas y Fuentes  │
│   Spring Boot tiene acceso DB     │    │ - Nginx reverse-proxy         │
└───────────────────────────────────┘    └───────────────────────────────┘
```

---

## ⚙️ Explicación Detallada de Cada Apartado

### 1. Worker de Ingesta & NLP (`worker-python`)

- **Ciclo de Sondeo:** Consulta periódicamente (`GET /api/v1/internal/rules`) al backend utilizando una cabecera segura `X-Service-Token` para obtener las fuentes web (`sources`) y las palabras clave activas (`filter_rules`).
- **Blindaje Anti-SSRF:** Antes de iniciar cualquier conexión de red externa, la función `validate_safe_url()` resuelve la IP del host y bloquea de inmediato accesos a redes privadas (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`), loopback (`127.0.0.1`) o direcciones de metadatos cloud (`169.254.169.254`).
- **Prevención Anti-DoS:** La descarga web se realiza en *streaming* con un corte duro de **5 MB** para evitar ataques por bombas de descompresión o archivos infinitos.
- **Deduplicación SHA-256:** Calcula la firma criptográfica del contenido (`content_hash`). Si el documento ya fue procesado, se descarta antes de la inferencia.
- **Pre-Filtrado Heurístico en Memoria:** Limpia el DOM con BeautifulSoup eliminando scripts, estilos y menús. Evalúa expresiones regulares contra las palabras clave activas; si no hay coincidencias diana, se descarta **a coste cero de tokens de LLM**.
- **Inferencia Semántica con Groq LPU:** Invoca al modelo en Groq Cloud forzando formato JSON estricto (`response_format={"type": "json_object"}`). Utiliza **Tenacity** para realizar reintentos con retroceso exponencial (*exponential backoff*) ante límites de tasa HTTP 429.
- **Validación Pydantic:** Valida que el JSON recibido contenga título, resumen ejecutivo, categoría, score de relevancia (0 a 100), keywords y metadatos antes de despachar el payload a Spring Boot.

### 2. Core Transaccional y API (`backend-spring`)

- **Arquitectura Stateless y Seguridad:** Basado en **Spring Boot 3.3.5 / Java 21 LTS** con Spring Security 6. Implementa:
  - `InternalServiceFilter`: Valida el token del worker en **tiempo constante criptográfico** (`MessageDigest.isEqual`) mitigando ataques de temporización (*timing attacks*).
  - `JwtAuthenticationFilter`: Protege las rutas web mediante tokens firmados con **HMAC-SHA512** (claves de 512 bits) y roles estandarizados (`ROLE_ADMIN` y `ROLE_ANALYST`).
  - Cabeceras de protección HTTP: `Content-Security-Policy: default-src 'self'` y `X-Frame-Options: DENY` (anti-*Clickjacking*).
- **Ingesta Atómica (`IngestService`):** Persiste de forma idempotente en PostgreSQL el contenido en bruto (`raw_items`) y el resultado estructurado (`processed_records`).
- **Búsqueda Instantánea Full-Text (`RecordSearchService`):** Ejecuta consultas SQL nativas mediante `to_tsvector('spanish', ...)` y `plainto_tsquery('spanish', ...)` aprovechando el índice `GIN` para devolver resultados ordenados por relevancia lingüística en **menos de 100 ms**.
- **Controlador Administrativo (`RuleController`):** Gestión dinámica de fuentes y directivas de pre-filtrado con protección de roles RBAC.

### 3. Persistencia Relacional y Migraciones (`PostgreSQL 16`)

- **Desacoplamiento y Aislamiento:** Corre como un contenedor aislado con perfil manual (`db-manual`, `restart: "no"`) en la red interna privada `backend-network`.
- **Extensiones Criptográficas:** Utiliza `pgcrypto` para la generación de UUIDs seguros (`gen_random_uuid()`) y contraseñas con `crypt(..., gen_salt('bf', 12))`.
- **Columna Generada STORED:** La tabla `processed_records` mantiene un vector `search_vector TSVECTOR` autogenerado y sincronizado al insertar cada registro.
- **Migraciones Versionadas con Flyway:**
  - `V1__Initial_Schema.sql`: Creación del esquema físico, claves foráneas e índices GIN.
  - `V2__Initial_Seed_Data.sql`: Inicialización del usuario administrador por defecto, fuentes web y reglas heurísticas iniciales.

### 4. Frontend SPA Empresarial (`frontend-angular`)

- **Angular 18/19 Standalone:** Sin módulos (`NgModules`) heredados; usa componentes autónomos, directivas y pipes puros.
- **Reactividad con Signals:** Manejo de estado con `signal()` y `computed()` en el servicio de autenticación y carga de registros, minimizando re-renderizados.
- **Vistas Integradas:**
  - **Login:** Autenticación reactiva contra Spring Boot con almacenamiento seguro del JWT.
  - **Dashboard Ejecutivo:** Tarjetas KPI de volumen, latencia media de inferencia Groq, promedio de relevancia y distribución por categorías.
  - **Explorador de Registros:** Búsqueda instantánea Full-Text con selector de categorías, tabla paginada y modal comparativo (texto original vs. resumen generado por IA).
  - **Gestor de Fuentes y Reglas:** Panel de administración exclusivo para administradores para crear y eliminar orígenes y palabras clave.
- **Nginx Reverse Proxy:** Servidor web de producción que gestiona el enrutamiento HTML5 y redirige las llamadas `/api/` hacia el contenedor de Spring Boot.

---

## 🚀 Despliegue Rápido en Local

### 1. Variables de Entorno

Copia el archivo de plantilla:

```bash
cp .env.example .env
```

Edita `.env` e introduce tu clave gratuita de Groq Cloud:

```ini
GROQ_API_KEY=gsk_tu_clave_de_groq
```

### 2. Iniciar la Base de Datos (Contenedor Desacoplado)

Por diseño de aislamiento, la base de datos corre de forma independiente bajo demanda:

```bash
docker compose up -d postgres-db
```

### 3. Iniciar el Ecosistema Completo de Aplicaciones

```bash
docker compose up --build -d
```

### 4. Acceso al Sistema

- **Aplicación Web SPA:** Abre tu navegador en **[http://localhost](http://localhost)**
- **Credenciales por defecto:**
  - **Usuario:** `admin`
  - **Contraseña:** `AdminSecure2026!`
- **Endpoint de Salud Backend:** `http://localhost:8080/actuator/health`
