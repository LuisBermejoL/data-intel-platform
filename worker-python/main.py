# Orquesta el ciclo de ingesta. Spring aporta la configuración y recibe los resultados; este proceso descarga y analiza las fuentes.
import os
import time
import logging
import requests
from extractor import extract_and_process

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] (Worker) %(message)s"
)
logger = logging.getLogger("worker.main")

# El intervalo es global para todo el ciclo. La consulta de reglas se repite al comenzar cada vuelta.
SPRING_API_URL = os.environ.get("SPRING_API_URL", "http://spring-core:8080/api/v1/internal")
SERVICE_TOKEN_SECRET = os.environ.get("SERVICE_TOKEN_SECRET", "")
POLL_INTERVAL_SECONDS = int(os.environ.get("POLL_INTERVAL_SECONDS", "30"))

def fetch_active_rules_and_sources() -> tuple[list[str], list[str]]:
    """Consulta la API de Spring Boot con el token seguro para obtener directivas."""
    headers = {"X-Service-Token": SERVICE_TOKEN_SECRET}
    try:
        res = requests.get(f"{SPRING_API_URL}/rules", headers=headers, timeout=10)
        if res.status_code == 200:
            # El contrato interno entrega fuentes y reglas globales activas. Aquí solo se usan sus URL y palabras clave.
            data = res.json()
            keywords = [r["keyword"] for r in data.get("rules", []) if r.get("isActive", True)]
            sources = [s["url"] for s in data.get("sources", []) if s.get("isActive", True)]
            return sources, keywords
        else:
            logger.warning(f"No se pudieron sincronizar reglas (HTTP {res.status_code})")
    except Exception as e:
        logger.warning(f"Error conectando con Spring Core API: {e}")
    return [], []

def dispatch_ingest(payload_dict: dict) -> bool:
    """Envía el resultado validado a Spring Boot para su persistencia en PostgreSQL."""
    headers = {
        "X-Service-Token": SERVICE_TOKEN_SECRET,
        "Content-Type": "application/json"
    }
    try:
        res = requests.post(
            f"{SPRING_API_URL}/ingest",
            json=payload_dict,
            headers=headers,
            timeout=8
        )
        # El controlador devuelve 201 al crear un registro y 200 si el hash ya existía en BD.
        # En ambos casos el hash queda cubierto en caché local para evitar re-inferencias en Groq.
        if res.status_code in (200, 201):
            return True
        logger.error(f"Fallo en ingesta de Spring (HTTP {res.status_code}): {res.text}")
    except Exception as e:
        logger.error(f"Error enviando payload a Spring Boot: {e}")
    return False

def main():
    logger.info("Iniciando Worker de Ingesta & NLP (Python 3.12 / Groq LPU)...")
    # Esta caché vive en el proceso. PostgreSQL conserva el hash entre reinicios y aplica su restricción única.
    seen_hashes: set[str] = set()

    while True:
        try:
            sources, keywords = fetch_active_rules_and_sources()
            if not sources or not keywords:
                logger.info("En espera de fuentes o reglas activas configuradas en el sistema...")
            else:
                logger.info(f"Ciclo de escaneo: {len(sources)} fuentes, {len(keywords)} reglas activas.")
                for url in sources:
                    payload = extract_and_process(url, keywords, seen_hashes)
                    if payload:
                        success = dispatch_ingest(payload.model_dump())
                        if success:
                            seen_hashes.add(payload.contentHash)
                            logger.info(f"✓ Documento procesado y persistido: '{payload.analysis.title}' (Score: {payload.analysis.relevanceScore})")
        except Exception as e:
            logger.error(f"Error inesperado en ciclo del worker: {e}", exc_info=True)

        # Se espera al final del trabajo. El tiempo real entre ciclos incluye todo lo que tardó el sondeo.
        time.sleep(POLL_INTERVAL_SECONDS)

if __name__ == "__main__":
    main()
