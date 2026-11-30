package com.intel.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * DTO para la edición de usuarios por parte de un Administrador.
 * La contraseña es opcional (si se deja en blanco, no se modifica).
 */
// Nombre, correo y rol se envían juntos. Un estado nulo conserva el actual.
public record AdminUpdateUserDTO(
        @NotBlank(message = "El nombre de usuario es obligatorio")
        @Size(min = 3, max = 50, message = "El usuario debe tener entre 3 y 50 caracteres")
        String username,

        @NotBlank(message = "El correo electrónico es obligatorio")
        @Email(message = "El correo no es válido")
        String email,

        @Size(max = 100, message = "La contraseña no puede exceder 100 caracteres")
        String password,

        @NotBlank(message = "El rol es obligatorio")
        @Pattern(regexp = "ROLE_ADMIN|ROLE_ANALYST", message = "El rol debe ser ROLE_ADMIN o ROLE_ANALYST")
        String role,

        Boolean isEnabled
) {}
