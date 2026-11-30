package com.intel.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Entidad que representa a los usuarios del sistema (Administradores y Analistas).
 * Las contraseñas se almacenan mediante hash seguro BCrypt (cost=12).
 */
@Entity
@Table(name = "app_users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotBlank
    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @NotBlank
    @Email
    @Column(nullable = false, unique = true, length = 120)
    private String email;

    @NotBlank
    // Valor persistido de BCrypt que los servicios comparan al iniciar sesión.
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @NotBlank
    @Pattern(regexp = "ROLE_ADMIN|ROLE_ANALYST")
    @Column(nullable = false, length = 30)
    private String role; // ROLE_ADMIN o ROLE_ANALYST

    // Bloquea la emisión de nuevos JWT en el inicio de sesión si el administrador lo desactiva.
    @Column(name = "is_enabled", nullable = false)
    private Boolean isEnabled = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    // Establece la fecha de alta al insertar la cuenta.
    @PrePersist
    protected void onCreate() {
        this.createdAt = OffsetDateTime.now();
    }

    public User() {}

    public User(String username, String email, String passwordHash, String role) {
        this.username = username;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.isEnabled = true;
    }

    // Accesores internos. Los DTO de salida seleccionan el perfil y excluyen el hash.
    // Getters y Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public Boolean getIsEnabled() { return isEnabled; }
    public void setIsEnabled(Boolean isEnabled) { this.isEnabled = isEnabled; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
}
