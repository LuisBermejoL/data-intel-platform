from pydantic import BaseModel, Field
from typing import List, Literal

class AnalysisMetadata(BaseModel):
    entidades: List[str] = Field(default_factory=list)
    sentimiento: Literal["POSITIVO", "NEUTRO", "NEGATIVO"] = "NEUTRO"
    groqTokensUsed: int = 0
    inferenceLatencyMs: int = 0

class AnalysisResult(BaseModel):
    title: str = Field(..., max_length=150)
    summary: str
    category: Literal["TECNOLOGIA", "ECONOMIA", "REGULATORIO", "OPERACIONES", "OTRO"]
    relevanceScore: float = Field(..., ge=0.0, le=100.0)
    detectedKeywords: List[str] = Field(default_factory=list)
    metadataJson: AnalysisMetadata

class IngestPayload(BaseModel):
    sourceUrl: str
    rawContent: str
    contentHash: str
    analysis: AnalysisResult

class FilterRule(BaseModel):
    id: str
    keyword: str
    category: str
    weight: float = 1.0
    isActive: bool = True
