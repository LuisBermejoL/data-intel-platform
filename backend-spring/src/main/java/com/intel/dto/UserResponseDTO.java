package com.intel.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * DTO para la respuesta segura de información de usuario (sin exponer el hash de contraseña).
 */
public record UserResponseDTO(
        UUID id,
        String username,
        String email,
        String role,
        // La interfaz administrativa muestra el estado de la cuenta y su fecha de alta.
        Boolean isEnabled,
        OffsetDateTime createdAt
) {}
