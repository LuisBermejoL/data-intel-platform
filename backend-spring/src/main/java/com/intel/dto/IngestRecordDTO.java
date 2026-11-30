package com.intel.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

// El worker envía la URL, una muestra de texto, el SHA-256 de la respuesta
// descargada y el resultado estructurado producido por el modelo.
public record IngestRecordDTO(
    @NotBlank
    String sourceUrl,

    @NotBlank
    String rawContent,

    @NotBlank
    @Size(min = 64, max = 64)
    String contentHash,

    @NotNull
    AnalysisDTO analysis
) {
    // Los campos coinciden con los que IngestService guarda en processed_records.
    // metadataJson incorpora datos del modelo y de ejecución en un mapa flexible.
    public record AnalysisDTO(
        @NotBlank
        @Size(max = 150)
        String title,

        @NotBlank
        String summary,

        @NotBlank
        @Pattern(regexp = "TECNOLOGIA|ECONOMIA|REGULATORIO|OPERACIONES|OTRO")
        String category,

        @NotNull
        Double relevanceScore,

        List<String> detectedKeywords,

        Map<String, Object> metadataJson
    ) {}
}
