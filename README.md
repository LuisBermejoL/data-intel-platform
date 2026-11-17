# Plataforma Distribuida de Extracción Web, Inferencia LLM y Analítica

Plataforma empresarial de inteligencia operativa diseñada para la captura continua de fuentes web no estructuradas, deduplicación criptográfica, inferencia semántica con LLM ultra-rápido (**Groq Cloud LPU**) y visualización analítica de alta disponibilidad.

---

## 🏛️ Arquitectura del Sistema

- **Backend Core:** Java 21 LTS + Spring Boot 3.3.5 / Spring Security 6 (Transacciones ACID, JWT HS512, REST API).
- **Worker NLP & Ingesta:** Python 3.12+ (BeautifulSoup4, Tenacity, Pydantic v2, Groq LPU API con Llama 3.3 70B).
- **Frontend SPA:** Angular 18+ Standalone Components (NgRx Signals, Nginx Reverse Proxy).
- **Persistencia Relacional:** PostgreSQL 16/17 con índice `GIN` para búsqueda de texto completo sub-100ms (`tsvector`), soporte `JSONB` y migraciones con **Flyway**.

---

## 🚀 Puesta en Marcha Rápida con Docker Compose

### 1. Configuración de Variables de Entorno
Copia el archivo de variables de ejemplo:
```bash
cp .env.example .env
```
Edita `.env` e introduce tu clave de API de Groq (`GROQ_API_KEY`).

### 2. Iniciar la Base de Datos (Contenedor Desacoplado)
Por diseño de aislamiento y persistencia, PostgreSQL corre de forma independiente y no arranca de forma automática. Levántala cuando desees:
```bash
docker compose up -d postgres-db
```

### 3. Iniciar el Ecosistema Completo de Aplicaciones
```bash
docker compose up --build -d
```

Los servicios quedarán expuestos en:
- **Frontend Angular:** `http://localhost`
- **Backend Spring Boot Core:** `http://localhost:8080/api/v1`
- **Métricas de Salud (Actuator):** `http://localhost:8080/actuator/health`

---

## 🔒 Buenas Prácticas y Blindaje de Seguridad

- **Mitigación SSRF:** Validación estricta y bloqueo de llamadas a IPs de red interna, loopback y metadatos cloud en el worker.
- **Prevención DoS:** Descargas web con corte duro en 5MB y User-Agent rotativo.
- **Tokens en Tiempo Constante:** Autenticación inter-servicios con `MessageDigest.isEqual` contra ataques de temporización.
- **Contenedores no-root:** Ejecución aislada bajo usuarios de sistema sin privilegios.
