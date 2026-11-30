package com.intel.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Entidad que representa una fuente externa de extracción de datos.
 * Configura el origen (URL), tipo de ingesta (RSS, API, Scraping HTML)
 * y la frecuencia de sondeo periódica del worker.
 */
@Entity
@Table(name = "sources")
public class Source {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @NotBlank
    @Column(nullable = false, length = 100)
    private String name;

    @NotBlank
    @Column(name = "url_origin", nullable = false, unique = true, columnDefinition = "TEXT")
    private String urlOrigin;

    @NotBlank
    @Column(name = "source_type", nullable = false, length = 30)
    // Tipo declarado de fuente. En el ciclo actual se descarga y extrae HTML.
    private String sourceType; // API, RSS, SCRAPING_HTML

    @NotNull
    @Min(5)
    @Column(name = "poll_frequency_minutes", nullable = false)
    // Intervalo almacenado con la fuente. El worker actualmente realiza el sondeo por lote.
    private Integer pollFrequencyMinutes = 30;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    /**
     * Usuario propietario de la fuente.
     * Si es NULL, representa una fuente GLOBAL creada por administradores.
     * Si contiene un UUID, es una fuente PRIVADA creada por un analista/usuario normal.
     */
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // Inicializa las fechas de creación y actualización para el listado de fuentes.
    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Source() {}

    public Source(String name, String urlOrigin, String sourceType, Integer pollFrequencyMinutes) {
        this.name = name;
        this.urlOrigin = urlOrigin;
        this.sourceType = sourceType;
        this.pollFrequencyMinutes = pollFrequencyMinutes != null ? pollFrequencyMinutes : 30;
        this.isActive = true;
    }

    // Accesores de configuración y pertenencia. La autorización se resuelve en RuleService.
    // Getters y Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getUrlOrigin() { return urlOrigin; }
    public void setUrlOrigin(String urlOrigin) { this.urlOrigin = urlOrigin; }

    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }

    public Integer getPollFrequencyMinutes() { return pollFrequencyMinutes; }
    public void setPollFrequencyMinutes(Integer pollFrequencyMinutes) { this.pollFrequencyMinutes = pollFrequencyMinutes; }

    public Boolean getIsActive() { return isActive; }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
