package com.intel.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

// Contrato del formulario de fuentes: URL de origen, tipo y frecuencia declarada.
// El propietario se deriva de la sesión y queda fuera de este payload.
public record CreateSourceDTO(
    @NotBlank
    String name,

    @NotBlank
    @Pattern(regexp = "^https?://.*", message = "La URL debe usar esquema http:// o https://")
    String urlOrigin,

    @NotBlank
    @Pattern(regexp = "API|RSS|SCRAPING_HTML")
    String sourceType,

    @Min(5)
    Integer pollFrequencyMinutes
) {}
