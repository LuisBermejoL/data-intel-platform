package com.intel.service;

import com.intel.dto.IngestRecordDTO;
import com.intel.model.ProcessedRecord;
import com.intel.model.RawItem;
import com.intel.model.Source;
import com.intel.repository.ProcessedRecordRepository;
import com.intel.repository.RawItemRepository;
import com.intel.repository.SourceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

/**
 * Servicio transaccional ACID responsable de la ingesta y persistencia atómica
 * de documentos procesados procedentes del Worker Python.
 */
@Service
public class IngestService {

    private static final Logger log = LoggerFactory.getLogger(IngestService.class);

    private final SourceRepository sourceRepository;
    private final RawItemRepository rawItemRepository;
    private final ProcessedRecordRepository processedRecordRepository;

    public IngestService(SourceRepository sourceRepository,
                         RawItemRepository rawItemRepository,
                         ProcessedRecordRepository processedRecordRepository) {
        this.sourceRepository = sourceRepository;
        this.rawItemRepository = rawItemRepository;
        this.processedRecordRepository = processedRecordRepository;
    }

    @Transactional
    public ProcessedRecord ingestRecord(IngestRecordDTO dto) {
        // El hash identifica los bytes de la respuesta original, incluso entre ciclos o fuentes.
        // La restricción UNIQUE de PostgreSQL respalda esta comprobación previa.
        // 1. Comprobación idempotente de deduplicación
        if (rawItemRepository.existsByContentHash(dto.contentHash())) {
            log.info("Descarte por duplicado hash existente: {}", dto.contentHash());
            return null;
        }

        // La URL vincula el análisis a su fuente; si falta, se registra con valores por defecto.
        // 2. Obtención o registro dinámico de la fuente
        Source source = sourceRepository.findByUrlOrigin(dto.sourceUrl())
                .orElseGet(() -> {
                    Source newSource = new Source("Auto-Discovered Source", dto.sourceUrl(), "SCRAPING_HTML", 30);
                    return sourceRepository.save(newSource);
                });

        // Se guarda por separado la muestra original que envía el worker para conservar el contexto.
        // 3. Persistencia del contenido en bruto
        RawItem rawItem = new RawItem(source, dto.rawContent(), dto.contentHash());
        rawItem = rawItemRepository.save(rawItem);

        // El resultado estructurado referencia esa muestra. Ambas escrituras comparten transacción.
        // 4. Persistencia estructurada del registro analizado por IA
        var analysis = dto.analysis();
        ProcessedRecord record = new ProcessedRecord(
                rawItem,
                analysis.title(),
                analysis.summary(),
                analysis.category(),
                BigDecimal.valueOf(analysis.relevanceScore()),
                analysis.detectedKeywords(),
                analysis.metadataJson()
        );

        ProcessedRecord saved = processedRecordRepository.save(record);
        log.info("Registro procesado guardado exitosamente: ID={}, Título='{}'", saved.getId(), saved.getTitle());
        return saved;
    }
}
