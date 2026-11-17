package com.intel.dto;

import java.util.UUID;

public record AuthResponseDTO(
    String token,
    String tokenType,
    UUID userId,
    String username,
    String email,
    String role
) {
    public AuthResponseDTO(String token, UUID userId, String username, String email, String role) {
        this(token, "Bearer", userId, username, email, role);
    }
}
