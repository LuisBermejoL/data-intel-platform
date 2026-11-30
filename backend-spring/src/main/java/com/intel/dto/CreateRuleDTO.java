package com.intel.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;

// La palabra se utiliza en el prefiltro del worker. Categoría y peso describen
// la regla y su propietario se asigna en el servicio según la cuenta autenticada.
public record CreateRuleDTO(
    @NotBlank
    String keyword,

    @NotBlank
    @Pattern(regexp = "TECNOLOGIA|ECONOMIA|REGULATORIO|OPERACIONES|OTRO")
    String category,

    @DecimalMin("0.00")
    BigDecimal weight
) {}
