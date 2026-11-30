# Implementa la secuencia descarga, deduplicación, prefiltrado, análisis y validación de un documento.
import re
import socket
import hashlib
import ipaddress
import logging
import requests
from urllib.parse import urlparse
from bs4 import BeautifulSoup
from models import IngestPayload, AnalysisResult
from nlp_client import analyze_content

logger = logging.getLogger("worker.extractor")

def validate_safe_url(url: str) -> bool:
    """Previene ataques SSRF bloqueando esquemas no HTTP(S) y rangos IP (IPv4/IPv6) privados o reservados."""
    try:
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https"):
            return False
        hostname = parsed.hostname
        if not hostname:
            return False
        # Se comprueban todas las direcciones IPv4 e IPv6 resueltas por DNS antes de abrir la conexión.
        addr_info = socket.getaddrinfo(hostname, None)
        if not addr_info:
            return False
        for entry in addr_info:
            ip_str = entry[4][0].split("%")[0]
            ip = ipaddress.ip_address(ip_str)
            if (
                ip.is_private
                or ip.is_loopback
                or ip.is_link_local
                or ip.is_reserved
                or ip.is_multicast
                or ip.is_unspecified
            ):
                logger.warning(f"Intento SSRF bloqueado para IP {ip_str} (URL: {url})")
                return False
        return True
    except Exception as e:
        logger.warning(f"Error validando URL {url}: {e}")
        return False

def extract_and_process(source_url: str, active_keywords: list[str], seen_hashes: set[str]) -> IngestPayload | None:
    # None indica que el documento no produjo un resultado para enviar, por descarte o por error.
    if not validate_safe_url(source_url):
        logger.error(f"URL descartada por política de seguridad SSRF: {source_url}")
        return None

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    }

    try:
        # Se leen bloques hasta el tope de tamaño. Las redirecciones automáticas están deshabilitadas.
        # Prevención DoS: Límite duro de 5MB en descarga en streaming
        with requests.get(source_url, headers=headers, timeout=12, stream=True, allow_redirects=False) as res:
            res.raise_for_status()
            raw_bytes = bytearray()
            for chunk in res.iter_content(chunk_size=16384):
                raw_bytes.extend(chunk)
                if len(raw_bytes) > 5 * 1024 * 1024:
                    logger.warning(f"Descarga cortada por exceder 5MB (anti-DoS): {source_url}")
                    return None
        raw_content = bytes(raw_bytes)
    except Exception as e:
        logger.error(f"Error descargando {source_url}: {e}")
        return None

    # El hash identifica los bytes descargados. El texto guardado se limpia y se recorta más adelante.
    content_hash = hashlib.sha256(raw_content).hexdigest()
    if content_hash in seen_hashes:
        logger.info(f"Contenido duplicado omitido por hash ({content_hash[:8]}): {source_url}")
        return None

    # Limpieza estricta de DOM HTML
    soup = BeautifulSoup(raw_content, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "iframe"]):
        tag.decompose()

    clean_text = soup.get_text(separator=" ", strip=True)
    if len(clean_text) < 100:
        logger.warning(f"Texto insuficiente extraído de {source_url} (<100 chars)")
        return None

    # Pre-filtrado heurístico en memoria (a coste cero de LLM)
    # Se escapan las palabras configuradas para buscarlas como texto literal. Los límites evitan coincidencias parciales.
    pattern = re.compile(r'\b(' + '|'.join(re.escape(k) for k in active_keywords) + r')\b', re.IGNORECASE)
    matched_keywords = list(set(pattern.findall(clean_text)))
    if not matched_keywords:
        logger.info(f"Descarte heurístico a coste cero (sin keywords activas): {source_url}")
        return None

    # Inferencia LLM estructurada
    try:
        raw_json, tokens_used, latency_ms = analyze_content(clean_text)
        analysis_obj = AnalysisResult.model_validate_json(raw_json)
        # Las coincidencias y las métricas de ejecución proceden del worker, que las añade a la respuesta validada.
        analysis_obj.detectedKeywords = matched_keywords
        analysis_obj.metadataJson.groqTokensUsed = tokens_used
        analysis_obj.metadataJson.inferenceLatencyMs = latency_ms

        # Se envía una muestra de texto limpio y el hash completo, junto con el análisis estructurado.
        return IngestPayload(
            sourceUrl=source_url,
            rawContent=clean_text[:4000],
            contentHash=content_hash,
            analysis=analysis_obj
        )
    except Exception as e:
        logger.error(f"Error en inferencia/validación NLP para {source_url}: {e}")
        return None
