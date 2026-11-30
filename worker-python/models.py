from pydantic import BaseModel, Field
from typing import List, Literal

# Metadatos del análisis. Las entidades y el sentimiento vienen del modelo, y las métricas las añade el worker.
class AnalysisMetadata(BaseModel):
    entidades: List[str] = Field(default_factory=list)
    sentimiento: Literal["POSITIVO", "NEUTRO", "NEGATIVO"] = "NEUTRO"
    groqTokensUsed: int = 0
    inferenceLatencyMs: int = 0

# Se valida el JSON contra este contrato antes de mandarlo a Spring. Categoría y relevancia tienen valores acotados.
class AnalysisResult(BaseModel):
    title: str = Field(..., max_length=150)
    summary: str
    category: Literal["TECNOLOGIA", "ECONOMIA", "REGULATORIO", "OPERACIONES", "OTRO"]
    relevanceScore: float = Field(..., ge=0.0, le=100.0)
    detectedKeywords: List[str] = Field(default_factory=list)
    metadataJson: AnalysisMetadata

# Forma del cuerpo HTTP que espera IngestRecordDTO. El hash identifica la descarga y rawContent guarda una muestra limpia.
class IngestPayload(BaseModel):
    sourceUrl: str
    rawContent: str
    contentHash: str
    analysis: AnalysisResult

# Representación tipada de la regla interna. El sondeo actual consume como diccionarios los datos que recibe.
class FilterRule(BaseModel):
    id: str
    keyword: str
    category: str
    weight: float = 1.0
    isActive: bool = True
