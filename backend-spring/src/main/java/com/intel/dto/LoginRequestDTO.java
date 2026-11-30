package com.intel.dto;

import jakarta.validation.constraints.NotBlank;

// Credenciales recibidas del formulario. AuthService las coteja con la cuenta almacenada.
public record LoginRequestDTO(
    @NotBlank
    String username,

    @NotBlank
    String password
) {}
