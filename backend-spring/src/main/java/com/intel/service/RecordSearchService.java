package com.intel.service;

import com.intel.dto.RecordResponseDTO;
import com.intel.model.ProcessedRecord;
import com.intel.repository.ProcessedRecordRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Servicio de consulta y búsqueda Full-Text de registros analizados.
 * Conecta la SPA de Angular con los índices de texto completo GIN de PostgreSQL.
 */
@Service
@Transactional(readOnly = true)
public class RecordSearchService {

    private final ProcessedRecordRepository repository;

    public RecordSearchService(ProcessedRecordRepository repository) {
        this.repository = repository;
    }

    /**
     * Búsqueda paginada y filtrada con resolución en sub-100ms.
     */
    public Page<RecordResponseDTO> findRecords(String query, String category, Pageable pageable) {
        Page<ProcessedRecord> records;

        if (query != null && !query.isBlank() && category != null && !category.isBlank()) {
            records = repository.searchFullTextAndCategory(query.trim(), category.trim(), pageable);
        } else if (query != null && !query.isBlank()) {
            records = repository.searchFullText(query.trim(), pageable);
        } else if (category != null && !category.isBlank()) {
            records = repository.findByCategory(category.trim(), pageable);
        } else {
            records = repository.findAll(pageable);
        }

        return records.map(this::mapToDTO);
    }

    /**
     * Detalle de un registro individual por UUID.
     */
    public Optional<RecordResponseDTO> findById(UUID id) {
        return repository.findById(id).map(this::mapToDTO);
    }

    /**
     * Métricas agregadas para alimentar el Dashboard Ejecutivo en Angular.
     */
    public List<Map<String, Object>> getMetrics() {
        return repository.getCategoryMetrics();
    }

    private RecordResponseDTO mapToDTO(ProcessedRecord r) {
        String sourceUrl = (r.getRawItem() != null && r.getRawItem().getSource() != null)
                ? r.getRawItem().getSource().getUrlOrigin()
                : "";

        return new RecordResponseDTO(
                r.getId(),
                r.getTitle(),
                r.getSummary(),
                r.getCategory(),
                r.getRelevanceScore(),
                r.getDetectedKeywords(),
                r.getMetadataJson(),
                sourceUrl,
                r.getProcessedAt()
        );
    }
}
