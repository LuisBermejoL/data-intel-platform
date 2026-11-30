package com.intel.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Entidad que almacena los registros procesados y estructurados por el LLM (Groq LPU).
 * Contiene metadatos dinámicos JSONB, array de keywords detectadas y está optimizado
 * para consultas instantáneas en PostgreSQL mediante índices GIN.
 */
@Entity
@Table(name = "processed_records")
public class ProcessedRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Enlaza el análisis con su muestra original. La relación se carga al accederla.
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "raw_item_id", nullable = false)
    private RawItem rawItem;

    @NotBlank
    @Size(max = 255)
    @Column(nullable = false, length = 255)
    private String title;

    @NotBlank
    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    // Hibernate guarda las palabras detectadas como array de texto nativo de PostgreSQL.
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "detected_keywords", columnDefinition = "text[]")
    private List<String> detectedKeywords;

    @NotBlank
    @Pattern(regexp = "TECNOLOGIA|ECONOMIA|REGULATORIO|OPERACIONES|OTRO")
    @Column(nullable = false, length = 50)
    private String category;

    @NotNull
    @DecimalMin("0.00")
    @DecimalMax("100.00")
    @Column(name = "relevance_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal relevanceScore;

    // Los metadatos del modelo pueden variar entre análisis. JSONB permite esa estructura flexible.
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "metadata_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> metadataJson;

    @Column(name = "processed_at", nullable = false, updatable = false)
    private OffsetDateTime processedAt;

    // La fecha sirve para ordenar el listado por recencia y se fija al insertar.
    @PrePersist
    protected void onCreate() {
        this.processedAt = OffsetDateTime.now();
    }

    public ProcessedRecord() {}

    public ProcessedRecord(RawItem rawItem, String title, String summary, String category,
                           BigDecimal relevanceScore, List<String> detectedKeywords, Map<String, Object> metadataJson) {
        this.rawItem = rawItem;
        this.title = title;
        this.summary = summary;
        this.category = category;
        this.relevanceScore = relevanceScore;
        this.detectedKeywords = detectedKeywords;
        this.metadataJson = metadataJson != null ? metadataJson : Map.of();
    }

    // Accesores simples para leer o asignar los campos de la entidad. El índice de texto lo mantiene PostgreSQL.
    // Getters y Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public RawItem getRawItem() { return rawItem; }
    public void setRawItem(RawItem rawItem) { this.rawItem = rawItem; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public List<String> getDetectedKeywords() { return detectedKeywords; }
    public void setDetectedKeywords(List<String> detectedKeywords) { this.detectedKeywords = detectedKeywords; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public BigDecimal getRelevanceScore() { return relevanceScore; }
    public void setRelevanceScore(BigDecimal relevanceScore) { this.relevanceScore = relevanceScore; }

    public Map<String, Object> getMetadataJson() { return metadataJson; }
    public void setMetadataJson(Map<String, Object> metadataJson) { this.metadataJson = metadataJson; }

    public OffsetDateTime getProcessedAt() { return processedAt; }
}
