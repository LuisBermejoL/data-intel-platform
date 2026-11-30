package com.intel.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Entidad que define las directivas y palabras clave para el pre-filtrado
 * heurístico del Worker de Python en memoria (a coste cero de LLM).
 */
@Entity
@Table(name = "filter_rules")
public class FilterRule {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotBlank
    @Column(nullable = false, length = 100)
    private String keyword;

    @NotBlank
    @Column(nullable = false, length = 50)
    private String category; // TECNOLOGIA, ECONOMIA, REGULATORIO, OPERACIONES, OTRO

    @NotNull
    @DecimalMin("0.00")
    @Column(nullable = false, precision = 3, scale = 2)
    private BigDecimal weight = new BigDecimal("1.00");

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    /**
     * Propietario de la regla de filtrado.
     * Si es NULL, es GLOBAL (creada por ADMIN).
     * Si tiene UUID, es PRIVADA (creada por el usuario autenticado).
     */
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = OffsetDateTime.now();
    }

    public FilterRule() {}

    public FilterRule(String keyword, String category, BigDecimal weight) {
        this.keyword = keyword;
        this.category = category;
        this.weight = weight != null ? weight : new BigDecimal("1.00");
        this.isActive = true;
    }

    // Accesores de la regla. El worker aplica la palabra clave en el prefiltro
    // y conserva categoría y peso en la configuración que recibe.
    // Getters y Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getKeyword() { return keyword; }
    public void setKeyword(String keyword) { this.keyword = keyword; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public BigDecimal getWeight() { return weight; }
    public void setWeight(BigDecimal weight) { this.weight = weight; }

    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
}
