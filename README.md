# Data Intel Platform
### Plataforma Distribuida de Extracción Web Heurística, Inferencia NLP con LLM y Analítica Reactiva

**Data Intel Platform** es un ecosistema distribuido y endurecido en ciberseguridad diseñado para la **monitorización continua, deduplicación criptográfica, análisis semántico en tiempo real mediante LLM ultrarrápido (Groq LPU) y explotación analítica** de fuentes de información web no estructuradas (portales de noticias, boletines regulatorios, artículos técnicos y feeds RSS/Atom).

---

## 🏛️ Arquitectura del Sistema y Tecnologías

El sistema se compone de cuatro componentes desacoplados que interactúan a través de redes aisladas y contratos estrictos:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FUENTES WEB EXTERNAS                            │
│           (Portales HTML, Noticias, Boletines RSS, APIs JSON)           │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ HTTPS / Streaming (Max 5MB)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   WORKER INGESTA & NLP (Python 3.12+)                  │
│  - Descarga controlada (User-Agent rotativo, blindaje anti-SSRF)       │
│  - Deduplicación local SHA-256 (`content_hash`)                        │
│  - Pre-filtrado Heurístico en memoria (Regex a coste cero de LLM)      │
│  - Inferencia LLM estructurada (Groq Cloud LPU + Tenacity + Pydantic)   │
└─────────────────┬───────────────────────────────────▲──────────────────┘
                  │                                   │
   POST /internal/ingest (Payload)    GET /internal/rules (Config)
   [Cabecera: X-Service-Token]        [Cabecera: X-Service-Token]
                  │                                   │
                  ▼                                   │
┌────────────────────────────────────────────────────────────────────────┐
│                  CORE TRANSACCIONAL (Spring Boot 3.3+)                 │
│  - Filtros de Autenticación (InternalServiceFilter & JwtFilter)        │
│  - Validación estricta DTO / Bean Validation (JSR-380)                 │
│  - Lógica transaccional ACID / Migraciones Flyway                      │
│  - API REST protegida por RBAC (Admin, Analyst, Worker)                │
└──────────────────┬──────────────────────────────────▲──────────────────┘
                   │                                  │
          JDBC Connection Pool                        │ REST API (JSON)
          (HikariCP, TLS 1.3)                         │ Bearer JWT (HMAC-SHA512)
                   │                                  │
                   ▼                                  │
┌───────────────────────────────────┐    ┌───────────────────────────────┐
│       POSTGRESQL 16 / 17          │    │    FRONTEND SPA (Angular 18+) │
│ - Schemas relacionales normalizados│   │ - Dashboard de métricas       │
│ - Índices GIN (Full-Text & JSONB) │    │ - Explorador con búsqueda GIN │
│ - Regla de Aislamiento: Contenedor│    │ - Gestor de Reglas y Fuentes  │
│   desacoplado sin autoarranque    │    │ - Proxy reverso con Nginx     │
└───────────────────────────────────┘    └───────────────────────────────┘
```

| Módulo | Tecnologías Principales | Rol en la Plataforma |
| :--- | :--- | :--- |
| **Backend Core** | Java 21 LTS, Spring Boot 3.3+, Spring Security 6, Spring Data JPA, Flyway | Núcleo transaccional ACID, API Gateway interna, autenticación JWT HMAC-SHA512 y RBAC. |
| **Worker NLP** | Python 3.12+, BeautifulSoup4, Pydantic v2, Tenacity, Groq Cloud API | Descarga segura, pre-filtrado regex en memoria, inferencia semántica con Groq LPU y despacho HTTP. |
| **Frontend SPA** | Angular 18/19 Standalone, NgRx Signals, Tailwind CSS, Nginx | Interfaz reactiva para usuarios, visualización de métricas en tiempo real y explorador Full-Text. |
| **Persistencia** | PostgreSQL 16 (Alpine), `pgcrypto`, índices GIN, TSVECTOR en español | Almacenamiento relacional, metadatos enriquecidos JSONB y motor de búsqueda de latencia &lt;100ms. |

---

## ⚙️ Explicación Detallada del Funcionamiento (Paso a Paso)

### 1. Gestión Dinámica de Fuentes y Reglas (`RuleService`)
- A través de la interfaz web o la API, los usuarios con rol `ROLE_ADMIN` configuran qué páginas web o feeds deben monitorizarse (`sources`) y qué palabras clave de interés deben rastrearse (`filter_rules`) con sus respectivas ponderaciones y categorías (`TECNOLOGIA`, `ECONOMIA`, `REGULATORIO`, `OPERACIONES`).
- Esta configuración queda persistida en PostgreSQL y disponible para el worker.

### 2. Sincronización Segura del Worker
- El worker de Python ejecuta un bucle continuo de sondeo cada `POLL_INTERVAL_SECONDS` (por defecto 30 segundos).
- Consulta al backend de Spring Boot mediante `GET /api/v1/internal/rules`. Esta llamada viaja protegida con la cabecera `X-Service-Token`, la cual es validada por Spring Security en **tiempo constante criptográfico** (`MessageDigest.isEqual`) para neutralizar ataques de temporización (*timing attacks*).

### 3. Extracción Web y Blindaje de Seguridad en Ingesta
- **Prevención SSRF (*Server-Side Request Forgery*):** Antes de descargar una URL, el worker resuelve el DNS y comprueba que la IP de destino no pertenezca a redes privadas (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), interfaces de loopback (`127.0.0.1`) o direcciones de metadatos Cloud (`169.254.169.254`). Si detecta una IP interna, aborta la petición.
- **Prevención DoS / Decompression Bomb:** Las descargas se realizan en modo streaming con un corte forzado si el contenido excede **5 MB**.
- **Deduplicación Criptográfica:** Se genera el hash SHA-256 (`content_hash`) de los bytes brutos. Si el documento ya fue procesado con anterioridad, se descarta inmediatamente sin consumir memoria ni recursos.
- **Saneamiento DOM:** BeautifulSoup descompone y elimina etiquetas que no aportan valor semántico (`<script>`, `<style>`, `<noscript>`, `<nav>`, `<footer>`, `<svg>`).

### 4. Filtrado Heurístico en Memoria (Coste Cero de IA)
- El texto plano depurado se evalúa contra expresiones regulares compiladas que contienen las palabras clave activas sincronizadas de Spring Boot.
- **Optimización de costes:** Si un documento descargado no contiene ninguna de las palabras clave diana, **se descarta en memoria** sin llamar a la API de inferencia. Esto asegura que solo el contenido relevante consuma tokens de LLM.

### 5. Inferencia Semántica con Groq Cloud LPU
- Si el documento supera el filtro heurístico, se envía al motor de inferencia de **Groq Cloud** con el modelo configurado (`qwen/qwen3.8-27b` u otros modelos de inferencia ultrarrápida LPU).
- Se utiliza `temperature=0.1` y forzado de salida JSON estructurado (`response_format={"type": "json_object"}`).
- **Resiliencia ante Límites de Tasa (HTTP 429):** La librería **Tenacity** reintenta la llamada automáticamente con retroceso exponencial (`wait_exponential`) si la API de Groq alcanza límites de cuota por minuto, garantizando que el worker nunca se caiga.
- **Validación Tipada con Pydantic v2:** La respuesta JSON generada por la IA se parsea y valida contra modelos Pydantic (`AnalysisResult`), garantizando que campos como `relevanceScore`, `summary`, `category` y `metadataJson` cumplan los tipos antes de salir del worker.

### 6. Ingesta Transaccional ACID en Spring Boot
- El worker envía el payload estructurado mediante `POST /api/v1/internal/ingest` autenticado por `X-Service-Token`.
- Spring Boot valida el cuerpo mediante Bean Validation (JSR-380).
- Dentro de una transacción atómica (`@Transactional`):
  1. Se registra o asocia la fuente (`Source`).
  2. Se almacena el texto bruto con su firma única en `raw_items`.
  3. Se persiste el análisis en `processed_records`.
- PostgreSQL calcula automáticamente en tiempo de inserción la columna generada `search_vector`:
  ```sql
  to_tsvector('spanish', coalesce(title, '') || ' ' || coalesce(summary, ''))
  ```
  y actualiza de forma transparente el índice `GIN`, habilitando búsquedas instantáneas en lenguaje natural en español sin recurrir a motores externos como Elasticsearch.

### 7. Explotación Analítica en la SPA (Angular 18/19)
- **Autenticación JWT:** Inicio de sesión en `/api/v1/auth/login` con verificación de contraseñas mediante **BCrypt** (`cost=12`) y generación de tokens **HMAC-SHA512**.
- **Gestión de Estado Reactiva con Signals:** La interfaz utiliza `signal()` y `computed()` para sincronizar datos en tiempo real.
- **Vistas Disponibles:**
  - **Dashboard Ejecutivo:** Tarjetas KPI de total de registros, distribución porcentual por categorías, latencia de inferencia Groq e índice medio de relevancia.
  - **Explorador de Registros:** Tabla paginada reactiva conectada al índice nativo `GIN` con selector de categorías y visor modal comparativo.
  - **Gestor de Fuentes y Reglas:** Panel de administración exclusivo para `ROLE_ADMIN` para dar de alta o baja orígenes web y palabras clave de pre-filtrado.

---

## 🚀 Despliegue y Puesta en Marcha con Docker

### Requisitos Previos
- Docker Desktop instalado y en ejecución en Windows, Linux o macOS.
- Una clave de API gratuita de Groq Cloud ([console.groq.com/keys](https://console.groq.com/keys)).

### 1. Configurar Variables de Entorno
Copia la plantilla de entorno:
```bash
cp .env.example .env
```
Abre `.env` y añade tu clave de Groq:
```ini
GROQ_API_KEY=gsk_tu_clave_real_de_groq_aqui
```

### 2. Iniciar la Base de Datos (Contenedor Aparte y Desacoplado)
Por diseño de aislamiento y persistencia, PostgreSQL opera en un contenedor independiente bajo el perfil `db-manual` (no arranca solo). Inícialo cuando desees:
```bash
docker compose up -d postgres-db
```

### 3. Iniciar el Ecosistema Completo de Aplicaciones
```bash
docker compose up -d --build
```

Esto compilará y arrancará en segundo plano:
- `intel_postgres` (PostgreSQL 16 en puerto `5432`).
- `intel_spring_core` (Spring Boot 3 en puerto interno `8080`).
- `intel_worker_python` (Daemon de extracción e inferencia).
- `intel_frontend_angular` (SPA Angular servida por Nginx en puerto `80`).

---

## 🔑 Credenciales por Defecto

Una vez desplegado el stack, abre tu navegador en **[http://localhost](http://localhost)**:

- **Usuario:** `admin`
- **Contraseña:** `AdminSecure2026!`
- **Rol:** `ROLE_ADMIN`

*(La contraseña se encuentra hasheada de fábrica en la base de datos con BCrypt mediante la función nativa `crypt()` de `pgcrypto`).*

---

## 🔒 Buenas Prácticas de Ciberseguridad Aplicadas

- **Aislamiento de Red:** PostgreSQL y el Core residen en `backend-network`, sin exponer puertos críticos al exterior en entornos productivos.
- **Mitigación SSRF:** Validación rigurosa de direcciones IP antes de cualquier petición saliente en el Worker.
- **Prevención DoS:** Límites estrictos de 5 MB por documento web en streaming y User-Agent rotativo.
- **Protección contra Timing Attacks:** Comparación segura de tokens con `MessageDigest.isEqual`.
- **Firma JWT Robusta:** Algoritmo HMAC-SHA512 con clave secreta de más de 512 bits de entropía.
- **Contenedores no-root:** Los Dockerfiles ejecutan los procesos bajo usuarios sin privilegios del sistema (`appuser`).
