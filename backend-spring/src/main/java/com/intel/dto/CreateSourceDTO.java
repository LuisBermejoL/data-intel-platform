package com.intel.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CreateSourceDTO(
    @NotBlank
    String name,

    @NotBlank
    String urlOrigin,

    @NotBlank
    @Pattern(regexp = "API|RSS|SCRAPING_HTML")
    String sourceType,

    @Min(5)
    Integer pollFrequencyMinutes
) {}
