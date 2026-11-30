package com.intel.dto;

import java.util.UUID;

// Contrato de inicio de sesión y registro. El cliente usa el token para autenticar
// peticiones y los demás campos para identificar al usuario y mostrar su rol.
public record AuthResponseDTO(
    String token,
    String tokenType,
    UUID userId,
    String username,
    String email,
    String role
) {
    // Las cuentas de la interfaz usan el esquema Authorization: Bearer.
    public AuthResponseDTO(String token, UUID userId, String username, String email, String role) {
        this(token, "Bearer", userId, username, email, role);
    }
}
