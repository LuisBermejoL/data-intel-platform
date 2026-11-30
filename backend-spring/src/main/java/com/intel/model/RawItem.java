package com.intel.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Entidad que almacena el contenido en bruto extraído de la fuente web original.
 * Utiliza un content_hash criptográfico (SHA-256) único para garantizar la
 * deduplicación estricta y evitar inferencias redundantes en Groq Cloud.
 */
@Entity
@Table(name = "raw_items")
public class RawItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Una misma fuente puede dar lugar a múltiples muestras de contenido.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "source_id", nullable = false)
    private Source source;

    @NotBlank
    @Column(name = "raw_content", nullable = false, columnDefinition = "TEXT")
    private String rawContent;

    @NotBlank
    // El SHA-256 hexadecimal identifica el cuerpo descargado y se conserva junto a la muestra.
    @Size(min = 64, max = 64)
    @Column(name = "content_hash", nullable = false, unique = true, length = 64)
    private String contentHash;

    @Column(name = "retrieved_at", nullable = false, updatable = false)
    private OffsetDateTime retrievedAt;

    // Registra la hora de inserción para ordenar y limpiar las muestras antiguas.
    @PrePersist
    protected void onCreate() {
        this.retrievedAt = OffsetDateTime.now();
    }

    public RawItem() {}

    public RawItem(Source source, String rawContent, String contentHash) {
        this.source = source;
        this.rawContent = rawContent;
        this.contentHash = contentHash;
    }

    // Accesores de la entidad. La deduplicación se decide en la ingesta y en el índice único.
    // Getters y Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public Source getSource() { return source; }
    public void setSource(Source source) { this.source = source; }

    public String getRawContent() { return rawContent; }
    public void setRawContent(String rawContent) { this.rawContent = rawContent; }

    public String getContentHash() { return contentHash; }
    public void setContentHash(String contentHash) { this.contentHash = contentHash; }

    public OffsetDateTime getRetrievedAt() { return retrievedAt; }
}
