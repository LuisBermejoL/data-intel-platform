package com.intel.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * DTO inmutable de respuesta al cliente para la visualización de registros procesados.
 * Proyecta los campos relevantes sin exponer detalles internos de la base de datos.
 */
public record RecordResponseDTO(
    UUID id,
    String title,
    String summary,
    String category,
    BigDecimal relevanceScore,
    List<String> detectedKeywords,
    Map<String, Object> metadataJson,
    // El servicio obtiene la URL navegando la relación del análisis con su fuente.
    String sourceUrl,
    OffsetDateTime processedAt
) {}
