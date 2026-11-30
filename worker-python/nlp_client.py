import os
import time
from groq import Groq
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

# Instrucciones fijas sobre formato y categorías. El texto descargado se envía por separado.
SYSTEM_PROMPT = """Eres un extractor analítico de datos de inteligencia operativa.
Analiza el texto suministrado y genera OBLIGATORIAMENTE un único objeto JSON válido sin formato markdown ni texto introductorio, cumpliendo con este esquema:
{
  "title": "Título conciso y profesional (máx 150 caracteres)",
  "summary": "Resumen ejecutivo en dos párrafos concisos y claros",
  "category": "Una de: TECNOLOGIA | ECONOMIA | REGULATORIO | OPERACIONES | OTRO",
  "relevanceScore": número flotante de 0.0 a 100.0 evaluando el impacto del suceso,
  "detectedKeywords": ["palabra1", "palabra2"],
  "metadataJson": {
    "entidades": ["Empresa/Institución 1", "Organismo 2"],
    "sentimiento": "POSITIVO | NEUTRO | NEGATIVO"
  }
}"""

# La primera inferencia inicializa el cliente y las siguientes reutilizan la conexión.
_client = None

def get_groq_client() -> Groq:
    global _client
    if _client is None:
        api_key = os.environ.get("GROQ_API_KEY")
        if not api_key:
            raise ValueError("Variable de entorno GROQ_API_KEY no configurada.")
        _client = Groq(api_key=api_key)
    return _client

# Se reintenta cualquier Exception hasta cinco intentos, con espera exponencial de 2 a 30 segundos.
@retry(
    stop=stop_after_attempt(5),
    wait=wait_exponential(multiplier=1.5, min=2, max=30),
    retry=retry_if_exception_type(Exception),
    reraise=True
)
def analyze_content(clean_text: str) -> tuple[str, int, int]:
    """
    Ejecuta la inferencia NLP en Groq LPU con reintentos automáticos ante rate-limiting (429).
    Retorna: (raw_json_str, tokens_utilizados, latencia_ms)
    """
    client = get_groq_client()
    start_time = time.time()
    
    # Modelo configurable por entorno (por defecto qwen/qwen3.8-27b activo en Groq LPU)
    model_name = os.environ.get("GROQ_MODEL", "qwen/qwen3.8-27b")
    
    # Se solicita un objeto JSON. Los campos concretos se validan con Pydantic al recibirlo.
    response = client.chat.completions.create(
        model=model_name,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": clean_text[:6000]}
        ],
        response_format={"type": "json_object"},
        temperature=0.1
    )
    
    # La latencia describe la petición que devolvió la respuesta, sin las esperas entre reintentos.
    latency_ms = int((time.time() - start_time) * 1000)
    raw_json = response.choices[0].message.content
    tokens_used = response.usage.total_tokens if hasattr(response, 'usage') and response.usage else 0
    
    return raw_json, tokens_used, latency_ms
