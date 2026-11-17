package com.intel.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;

public record CreateRuleDTO(
    @NotBlank
    String keyword,

    @NotBlank
    @Pattern(regexp = "TECNOLOGIA|ECONOMIA|REGULATORIO|OPERACIONES|OTRO")
    String category,

    @DecimalMin("0.00")
    BigDecimal weight
) {}
