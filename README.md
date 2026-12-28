# Data Intel Platform

### Plataforma Distribuida de Extracción Web Heurística, Inferencia NLP con LLM y Analítica Empresarial

Data Intel Platform monitoriza fuentes web, deduplica el contenido, lo analiza con un modelo de Groq Cloud y permite buscar los resultados. También incluye un ranking interactivo de modelos de IA y un buscador de hoteles con estimaciones de precio por noche.

---

## 🏛️ Arquitectura del Sistema y Funcionamiento por Módulos

El ecosistema está desacoplado en cuatro servicios autónomos orquestados mediante contenedores y redes segmentadas:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FUENTES WEB EXTERNAS                            │
│                  (Portales HTML, noticias y boletines)                 │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ HTTP / HTTPS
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
          (HikariCP)                                  │ Bearer JWT (HS512)
                   │                                  │
                   ▼                                  │
┌───────────────────────────────────┐    ┌───────────────────────────────┐
│           POSTGRESQL 16           │    │    FRONTEND SPA (Angular 18)  │
│ - Schemas relacionales            │    │ - Dashboard de métricas       │
│ - Índices GIN (Full-Text & JSONB) │    │ - Explorador con búsqueda GIN │
│ - Persistencia para Spring Boot   │    │ - Gestor de Reglas y Fuentes  │
│ - Puerto local para desarrollo    │    │ - Nginx reverse-proxy         │
└───────────────────────────────────┘    └───────────────────────────────┘
```

---

## ⚙️ Explicación Detallada de Cada Apartado

### 1. Worker de Ingesta & NLP (`worker-python`)

- **Ciclo de Sondeo:** Consulta periódicamente (`GET /api/v1/internal/rules`) al backend utilizando una cabecera segura `X-Service-Token` para obtener las fuentes web (`sources`) y las palabras clave activas (`filter_rules`).
- **Blindaje Anti-SSRF:** Antes de iniciar cualquier conexión de red externa, `validate_safe_url()` resuelve mediante `socket.getaddrinfo()` **todas** las direcciones IPv4 e IPv6 del host y bloquea de inmediato accesos a redes privadas (`10.0.0.0/8`, `192.168.0.0/16`, `172.16.0.0/12`, `fc00::/7`), loopback (`127.0.0.1`, `::1`), link-local / metadatos cloud (`169.254.169.254`, `fe80::/10`), reservadas o multicast.
- **Prevención Anti-DoS:** La descarga web se realiza en *streaming* con redirecciones deshabilitadas (`allow_redirects=False`) y un corte duro de **5 MB** para evitar ataques por bombas de descompresión o archivos infinitos.
- **Deduplicación SHA-256.** El worker descarta antes de la inferencia los hashes que recuerda en memoria. Si Spring guarda el análisis (HTTP 201) o confirma que el hash ya existía (HTTP 200), el worker recuerda ese hash para los siguientes ciclos.
- **Pre-Filtrado Heurístico en Memoria:** Limpia el DOM con BeautifulSoup eliminando scripts, estilos y menús. Evalúa expresiones regulares contra las palabras clave activas; si no hay coincidencias diana, se descarta **a coste cero de tokens de LLM**.
- **Inferencia semántica con Groq:** Usa el modelo configurable `GROQ_MODEL` (por defecto `qwen/qwen3.8-27b`) pidiendo una respuesta JSON mediante `response_format={"type": "json_object"}`. Tenacity realiza hasta cinco intentos ante excepciones y aplica esperas exponenciales entre ellos.
- **Validación Pydantic:** Valida que el JSON recibido contenga título, resumen ejecutivo, categoría, score de relevancia (0 a 100), keywords y metadatos antes de despachar el payload a Spring Boot.

### 2. Core Transaccional y API (`backend-spring`)

- **Arquitectura Stateless y Seguridad:** Basado en **Spring Boot 3.3.5 / Java 21 LTS** con Spring Security 6 y `@EnableMethodSecurity`. Implementa:
  - `InternalServiceFilter`: Valida al arranque que `SERVICE_TOKEN_SECRET` tenga al menos 32 bytes y compara el token del worker en **tiempo constante criptográfico** (`MessageDigest.isEqual`) mitigando ataques de temporización (*timing attacks*).
  - `JwtAuthenticationFilter`: Protege las rutas web mediante tokens firmados con **HMAC-SHA512** (claves de mínimo 512 bits) y roles estandarizados (`ROLE_ADMIN` y `ROLE_ANALYST`).
  - Endurecimiento de endpoints: Solo `/actuator/health` es público (con `show-details=when-authorized`), mientras `/actuator/**` y `/api/v1/admin/**` requieren `ROLE_ADMIN`.
  - Cabeceras de protección HTTP: `Content-Security-Policy` y `X-Frame-Options: DENY` (anti-*Clickjacking*).
- **Ingesta Atómica (`IngestService`):** Persiste de forma idempotente en PostgreSQL el contenido en bruto (`raw_items`) y el resultado estructurado (`processed_records`).
- **Búsqueda de texto completo (`RecordSearchService`):** Usa `plainto_tsquery('spanish', ...)` sobre el vector indexado con GIN. Ordena las coincidencias por relevancia textual (`ts_rank`) y, en caso de empate, por la puntuación del análisis (`relevance_score`).
- **Controladores Administrativos (`RuleController` y `DatabaseAdminController`):** Gestión multi-tenant de fuentes (validando esquema `http://`/`https://` en `CreateSourceDTO`) y reglas, además de CRUD de usuarios, estadísticas de PostgreSQL, `VACUUM ANALYZE` y limpieza de `raw_items` huérfanos.

### 3. Persistencia Relacional y Migraciones (`PostgreSQL 16`)

- **Desacoplamiento y Aislamiento:** Corre como un contenedor aislado con perfil manual (`db-manual`, `restart: "no"`) en la red interna privada `backend-network`.
- **Extensiones Criptográficas:** Utiliza `pgcrypto` para la generación de UUIDs seguros (`gen_random_uuid()`) y contraseñas con `crypt(..., gen_salt('bf', 12))`.
- **Columna Generada STORED:** La tabla `processed_records` mantiene un vector `search_vector TSVECTOR` autogenerado y sincronizado al insertar cada registro.
- **Migraciones Versionadas con Flyway:**
  - `V1__Initial_Schema.sql`: Creación del esquema físico, claves foráneas e índices GIN.
  - `V2__Initial_Seed_Data.sql`: Inicialización del usuario administrador por defecto, fuentes web y reglas heurísticas iniciales.
  - `V3__Multi_Tenant_Rules_And_Sources.sql`: Asocia reglas y fuentes privadas a su propietario.

### 4. Frontend SPA Empresarial (`frontend-angular`)

- **Angular 18.** Usa componentes autónomos, directivas y pipes.
- **Reactividad con Signals:** Manejo de estado con `signal()` y `computed()` en el servicio de autenticación y carga de registros, minimizando re-renderizados.
- **Vistas Integradas:**
  - **Login** inicia sesión contra Spring Boot y guarda el JWT en el almacenamiento local del navegador.
  - **Dashboard** muestra volumen, relevancia media y distribución por categorías. La tarjeta de latencia usa un valor fijo.
  - **Explorador de Registros** ofrece búsqueda de texto, categorías y detalle del análisis.
  - **Reglas y Fuentes** permite al administrador gestionar entradas globales y a los analistas gestionar las propias.
  - **Base de Datos** (solo `ROLE_ADMIN`) ofrece CRUD completo de usuarios, métricas de almacenamiento de PostgreSQL, `VACUUM ANALYZE` y limpieza de registros huérfanos.
- **Nginx Reverse Proxy:** Servidor web de producción que gestiona el enrutamiento HTML5, aplica cabeceras de seguridad (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), impone *rate limiting* (`15r/m`, `burst=10`, HTTP `429`) sobre `/api/v1/auth/` y redirige las llamadas `/api/` hacia el contenedor de Spring Boot.

## Guía de pestañas y filtros

### Acceso (`/login`)

Puedes iniciar sesión con usuario y contraseña o crear una cuenta de analista. Al abrir una pantalla protegida, la aplicación comprueba si hay una sesión vigente. Si el JWT guardado caducó, o una petición de la sesión actual a la API protegida devuelve HTTP 401, vuelve a Inicio de sesión con un aviso.

### Modelos IA (`/modelos-ia`)

Al abrir la pestaña o pulsar **Actualizar catálogo**, el navegador consulta OpenRouter. Puntúa los modelos elegibles del catálogo antes de aplicar los filtros. Excluye alias de enrutamiento, modelos vencidos, modelos sin endpoints publicados y algunas variantes Gemini 2.5 excluidas expresamente en el código. Tras filtrar, conserva la variante mejor puntuada por familia y muestra hasta diez barras con notas del 1 al 100. Una variante por lotes queda fuera cuando su familia tiene una variante de uso inmediato.

| Filtro | Efecto |
| --- | --- |
| Prioridad | Cambia el reparto de puntos entre potencia, coste y capacidades. |
| Capacidad necesaria | Exige una capacidad declarada por el catálogo. Se puede escoger imágenes, audio, vídeo, archivos, herramientas, salida estructurada, razonamiento configurable o contexto de al menos 128.000 tokens. **Cualquiera** deja el criterio abierto. |
| Coste medio máximo por millón de tokens | Admite **Sin límite**, **Gratis**, **1 USD**, **5 USD** y **20 USD**. Usa la media de las tarifas de entrada y salida de texto. Con un tope, excluye los modelos sin tarifa de texto comparable. **Gratis** exige una media de cero. |

| Prioridad | Potencia | Coste | Capacidades |
| --- | ---: | ---: | ---: |
| Equilibrada | 70 | 15 | 15 |
| Máxima potencia | 85 | 5 | 10 |
| Ahorro | 60 | 25 | 15 |
| Versatilidad | 65 | 10 | 25 |

- **Potencia.** Compara el índice de Artificial Analysis de cada modelo con el mayor índice del catálogo elegible. La referencia permanece fija al cambiar filtros.
- **Coste.** La media de entrada y salida se expresa en USD por millón de tokens. Un coste de cero recibe todos los puntos disponibles y un coste de 2 USD recibe la mitad. La contribución sigue bajando al subir el precio.
- **Capacidades.** Cada una de las ocho capacidades aporta la misma fracción de su criterio. Si falta benchmark o precio comparable, el criterio correspondiente aporta cero y el desglose marca la nota como provisional.

Cambiar un filtro recalcula el ranking con el catálogo ya cargado. Pasa el cursor, enfoca una barra con el teclado o selecciónala con clic o toque para ver el desglose, las tarifas y el contexto del modelo. La pantalla indica cuántas familias evaluó, cuántas tienen benchmark y cuándo se obtuvo el catálogo. Si falla una actualización, conserva la última carga correcta de la pestaña.

### Viajes (`/viajes`)

Elige una ciudad del desplegable o escribe otra y pulsa **Buscar ciudad**. Open-Meteo devuelve coincidencias que se añaden al desplegable. El botón **Filtrar** aplica las preferencias seleccionadas y carga los hoteles de ese destino. Puedes editar el formulario y volver a pulsarlo para aplicar los nuevos valores.

| Filtro | Efecto |
| --- | --- |
| Entrada, salida y adultos por habitación | Las dos fechas son opcionales. Si indicas fechas, la entrada debe ser desde hoy y la salida posterior. La ocupación admite de 1 a 6 adultos. Booking.com recibe las fechas y la ocupación de una habitación. Los rangos de la aplicación son referencias para dos adultos. |
| Estrellas | Escoge una categoría exacta de 1 a 5. **Cualquier categoría** incluye también hoteles sin estrellas informadas. |
| Distancia al centro | Limita el radio a 1, 3, 5 o 10 km en línea recta desde el centro de referencia de la ciudad. En Roma se usa el Panteón. |
| Servicio | Exige Wi-Fi, acceso en silla de ruedas o admisión de mascotas cuando el hotel lo declara en OpenStreetMap. **Cualquier servicio** deja el criterio abierto. |
| Presupuesto orientativo por noche | En euros. Incluye un hotel si el extremo inferior de su rango cabe en el presupuesto. Los hoteles sin referencia se pueden ver dejando el presupuesto vacío. |
| Prioridad | Cambia el orden de los hoteles que cumplen los demás filtros. |

- **Mejor calidad-precio.** Combina estrellas (40 %), cercanía (25 %) y precio relativo frente a la opción más barata del conjunto (35 %). Para comparar precios, usa el punto medio del rango. Los hoteles sin referencia quedan al final.
- **Lo más económico.** Ordena por el punto medio del rango, de menor a mayor. Los hoteles sin precio quedan al final.
- **La mejor calidad.** Ordena por estrellas y usa como desempate la valoración de huéspedes, si existe, y después la cercanía. Puedes dejar el presupuesto vacío.
- **Lo más céntrico.** Ordena por distancia al centro, de menor a mayor.

La ficha usa primero una referencia del hotel y después la de su categoría o ciudad. Florencia y Venecia tienen referencias propias aunque se elijan mediante **Buscar ciudad**. Para otros destinos sin datos locales, se muestra una **Estimación por país** cuando existe un índice de Eurostat. La aplicación ajusta los rangos de Madrid, Roma, París y Lisboa por el índice de precios de restaurantes y alojamiento de 2025, promedia los extremos y redondea el rango hacia fuera a decenas de euros. Si tampoco hay índice aplicable, se indica que falta una referencia.

El presupuesto y las prioridades de precio usan los rangos orientativos disponibles. Los hoteles de una misma categoría pueden compartir la misma estimación. Para consultar habitaciones, disponibilidad y tarifas de tu estancia, abre **Ver precio para mis fechas**. El enlace lleva el nombre del hotel y las preferencias de ocupación y fechas a Booking.com.

Roma, Madrid, Barcelona, París, Londres y Lisboa tienen directorios locales de OpenStreetMap con fecha, atribución y licencia ODbL. Cuando existe cobertura local suficiente, reutiliza ese directorio. Para otros destinos o radios mayores recurre a Overpass, con hasta 8,5 segundos de espera para esa consulta. Si falla y existe una copia parcial, muestra la cobertura disponible. Si no dispone de directorio, ofrece el enlace de búsqueda del destino en Booking.com. Los rangos guardados incluyen la fecha y el enlace de su fuente. Consultar esas referencias no requiere una clave de un proveedor de tarifas.

### Dashboard (`/dashboard`)

Al entrar, consulta los documentos procesados y muestra el total, cuántas categorías tienen registros y el recuento y la relevancia media por categoría. La cifra general de relevancia es la media de las medias por categoría, con el mismo peso para cada categoría. Esta vista carece de filtros manuales. La cifra de latencia y la etiqueta «100% Online» son texto fijo de la interfaz.

### Explorador (`/records`)

- **Categoría.** Elige Tecnología, Economía, Regulatorio, Operaciones, Otro o Todas las categorías. Cada cambio vuelve a consultar el backend con el texto actual.
- **Buscar.** Escribe un término y pulsa **Enter** o **Buscar**. PostgreSQL busca en el título y el resumen en español. Si hay texto, ordena por relevancia textual y desempata con la puntuación del análisis. Puedes combinar texto y categoría.

Cada consulta muestra la primera página de hasta 20 resultados. Si el campo de búsqueda está vacío, primero aparecen los registros procesados más recientemente. **Inspeccionar** abre el resumen, el enlace a la fuente y los tokens de Groq cuando ese dato está disponible.

### Fuentes y Reglas (`/rules`)

El selector **Todas**, **Globales** y **Mis Privadas** filtra en el navegador los dos paneles a la vez. **Todas** muestra las entradas que tu rol puede consultar. **Globales** muestra las que carecen de propietario. **Mis Privadas** muestra las privadas visibles para tu rol: las propias para un analista y las de todos los usuarios para un administrador.

El administrador crea entradas globales y puede borrar cualquiera. El analista ve las globales y las propias, y puede crear y borrar sus entradas privadas. El formulario de fuentes pide nombre y URL y crea una fuente HTML con una frecuencia nominal de 30 minutos. El formulario de reglas pide palabra clave y categoría y asigna un peso de 1. El worker solo consulta entradas globales activas, sondea las fuentes en un ciclo común y usa las palabras clave como prefiltro. La categoría y el peso de la regla quedan registrados como configuración.

### Base de Datos (`/database`)

Solo los administradores tienen acceso. **Gestión de Usuarios** lista las cuentas y permite crearlas, cambiar su perfil, rol, contraseña o estado, y borrarlas. El servicio protege la cuenta `admin` y la cuenta del administrador que tiene la sesión abierta. **Telemetría y Mantenimiento** muestra el tamaño de la base, conexiones, versión de PostgreSQL y, por tabla, tamaños y estimaciones de filas activas y muertas.

**Ejecutar VACUUM ANALYZE** recupera espacio reutilizable dentro de las tablas y actualiza las estadísticas del planificador. **Limpiar Huérfanos (Conservar 100)** pide confirmación y elimina descargas antiguas sin análisis asociado. Conserva las 100 más recientes y cualquier descarga vinculada a un análisis. La interfaz envía un valor fijo de 100 para `keepRecent`.

---

## Mapa del código

| Área | Punto de entrada y recorrido |
| --- | --- |
| Frontend | `frontend-angular/src/main.ts` inicia Angular. `app.config.ts` registra el router y el interceptor HTTP, `app.routes.ts` asigna cada URL a una vista y `app/core` reúne sesión, permisos, contratos y acceso a la API. `app/shared` contiene la navegación. |
| Datos y administración | En `app/features`, el dashboard resume los registros, el explorador los consulta por página, Reglas y Fuentes gestiona la configuración de ingesta y Base de Datos administra usuarios y mantenimiento de PostgreSQL. |
| Modelos IA | `model-ranking.component.ts` pide a OpenRouter el catálogo con las métricas de potencia y mantiene las preferencias. `model-ranking.ts` combina potencia, coste y capacidades y ordena los candidatos. La plantilla muestra las diez primeras barras y el desglose al interactuar con ellas. |
| Viajes | `hotel-search.component.ts` busca ciudades y carga el directorio de hoteles al pulsar Filtrar. Usa copias locales por destino cuando están disponibles. `hotel-search.ts` prepara la consulta, convierte los resultados, aplica preferencias y calcula el orden. `hotel-price-references.ts` contiene rangos orientativos por hotel, ciudad y categoría. |
| API de Spring | En `backend-spring/src/main/java/com/intel`, `config` autentica y autoriza, `controller` define las rutas, `dto` define los datos de entrada y salida, `service` implementa el flujo y `repository` consulta las entidades de `model`. |
| Worker | `worker-python/main.py` organiza el sondeo periódico de las fuentes globales activas. `extractor.py` descarga y limpia texto, `nlp_client.py` pide y valida el análisis de Groq y `models.py` define el contrato con Spring. El ciclo usa la palabra clave de las reglas como prefiltro y realiza un sondeo conjunto, con extracción HTML. |

### Migraciones y relaciones

- `V1__Initial_Schema.sql` crea `sources` y `filter_rules` para configuración, `app_users` para identidades y roles, `raw_items` para muestras y hashes únicos, y `processed_records` para análisis. Las muestras apuntan a sus fuentes y los análisis a sus muestras. El vector de búsqueda de texto en español se genera en PostgreSQL y el índice GIN acelera las consultas.
- `V2__Initial_Seed_Data.sql` añade la cuenta inicial, las fuentes y las palabras clave de arranque. Se ejecuta durante la migración del esquema.
- `V3__Multi_Tenant_Rules_And_Sources.sql` introduce la propiedad opcional de reglas y fuentes mediante `user_id`. Un valor nulo indica ámbito global. PostgreSQL elimina en cascada las reglas y fuentes privadas al borrar a su propietario, y las muestras y análisis de una fuente al borrarla.
- Flyway compara la suma de verificación de cada archivo versionado con su historial. Estas notas documentan las migraciones existentes desde el README para conservar su contenido exacto.

### Archivos de configuración JSON

- `angular.json` define la entrada de compilación, copia `public/` al resultado y configura presupuestos y nombres con hash para producción.
- `tsconfig.json` contiene las reglas comunes de TypeScript y Angular. `tsconfig.app.json` las hereda y configura la compilación de la aplicación.
- `package.json` define las dependencias y los comandos de npm. `package-lock.json` registra las versiones resueltas y lo actualiza npm.
- `frontend-angular/public/hotel-data/` contiene copias JSON de hoteles para destinos habituales. Angular las sirve como datos estáticos y aplica las preferencias de viaje al leerlas.
- JSON estricto carece de sintaxis para comentarios. Las explicaciones de estos archivos viven aquí.

## 🚀 Despliegue Rápido en Local

Ejecuta los pasos desde la raíz del repositorio con Docker en marcha y el complemento Docker Compose disponible.

### 1. Variables de Entorno

Crea `.env` a partir de la plantilla si aún no existe. En PowerShell, usa:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Revisa `DB_PASSWORD`, `SERVICE_TOKEN_SECRET` y `JWT_SECRET` en `.env`. Los secretos de servicio y JWT requieren al menos 32 y 64 bytes, respectivamente. Añade `GROQ_API_KEY` para que el worker pueda analizar contenido con Groq. Si usas una base ya inicializada, conserva sus credenciales.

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

- **Aplicación web.** Abre [http://localhost](http://localhost).
- **Administrador.** En una base recién inicializada, usa la contraseña inicial de `admin` definida en [la migración de datos iniciales](backend-spring/src/main/resources/db/migration/V2__Initial_Seed_Data.sql). Puedes cambiarla desde **Base de Datos**. En una base existente, usa la contraseña vigente.
- **Estado de los servicios.** Consulta `docker compose ps`. El worker espera a que Spring supere la comprobación interna de `/actuator/health`.

### Conexiones externas del navegador

**Modelos IA** consulta OpenRouter. **Viajes** consulta Open-Meteo para buscar otras ciudades y Overpass cuando el directorio local es insuficiente. La política `connect-src` del [Nginx del repositorio](frontend-angular/nginx.conf) permite esos servicios mediante sus dominios concretos. Si cambias un proveedor, actualiza también esta política. Las copias locales se sirven desde el mismo origen.
