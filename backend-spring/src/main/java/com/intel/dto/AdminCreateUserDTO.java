package com.intel.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * DTO para la creación manual de usuarios por parte de un Administrador.
 */
// El administrador elige el rol y puede dejar isEnabled vacío para usar el estado inicial.
public record AdminCreateUserDTO(
        @NotBlank(message = "El nombre de usuario es obligatorio")
        @Size(min = 3, max = 50, message = "El usuario debe tener entre 3 y 50 caracteres")
        @Pattern(regexp = "^[a-zA-Z0-9_.-]+$", message = "El nombre de usuario solo puede contener letras, números, puntos y guiones")
        String username,

        @NotBlank(message = "El correo electrónico es obligatorio")
        @Email(message = "El correo no es válido")
        String email,

        @NotBlank(message = "La contraseña es obligatoria")
        @Size(min = 8, max = 100, message = "La contraseña debe tener al menos 8 caracteres")
        String password,

        @NotBlank(message = "El rol es obligatorio")
        @Pattern(regexp = "ROLE_ADMIN|ROLE_ANALYST", message = "El rol debe ser ROLE_ADMIN o ROLE_ANALYST")
        String role,

        Boolean isEnabled
) {}
