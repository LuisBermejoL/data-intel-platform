package com.intel.controller;

import com.intel.dto.IngestRecordDTO;
import com.intel.model.ProcessedRecord;
import com.intel.repository.FilterRuleRepository;
import com.intel.repository.SourceRepository;
import com.intel.service.IngestService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Controlador de uso exclusivo por el Worker de Ingesta Python.
 * Protegido a nivel de red interna y por el filtro criptográfico InternalServiceFilter.
 */
@RestController
@RequestMapping("/api/v1/internal")
public class InternalIngestController {

    private final SourceRepository sourceRepository;
    private final FilterRuleRepository filterRuleRepository;
    private final IngestService ingestService;

    public InternalIngestController(SourceRepository sourceRepository,
                                  FilterRuleRepository filterRuleRepository,
                                  IngestService ingestService) {
        this.sourceRepository = sourceRepository;
        this.filterRuleRepository = filterRuleRepository;
        this.ingestService = ingestService;
    }

    /**
     * Retorna la lista activa de fuentes a sondear y palabras clave para el pre-filtrado heurístico.
     */
    @GetMapping("/rules")
    public ResponseEntity<Map<String, Object>> getActiveRulesAndSources() {
        // El worker recibe una proyección de configuración global activa. Las privadas quedan
        // disponibles en la interfaz del propietario pero fuera del ciclo compartido.
        var sources = sourceRepository.findAllByIsActiveTrueAndUserIdIsNull().stream()
                .map(s -> Map.of(
                        "id", s.getId().toString(),
                        "name", s.getName(),
                        "url", s.getUrlOrigin(),
                        "type", s.getSourceType(),
                        "isActive", s.getIsActive()
                ))
                .toList();

        var rules = filterRuleRepository.findAllByIsActiveTrueAndUserIdIsNull().stream()
                .map(r -> Map.of(
                        "id", r.getId().toString(),
                        "keyword", r.getKeyword(),
                        "category", r.getCategory(),
                        "weight", r.getWeight(),
                        "isActive", r.getIsActive()
                ))
                .toList();

        return ResponseEntity.ok(Map.of(
                "sources", sources,
                "rules", rules
        ));
    }

    /**
     * Endpoint transaccional de ingesta del Worker tras completar la inferencia en Groq Cloud.
     */
    @PostMapping("/ingest")
    public ResponseEntity<Map<String, Object>> ingestProcessedRecord(@Valid @RequestBody IngestRecordDTO dto) {
        ProcessedRecord record = ingestService.ingestRecord(dto);

        // Un hash repetido confirma que ya existe con HTTP 200. Una inserción nueva usa HTTP 201.
        if (record == null) {
            return ResponseEntity.status(HttpStatus.OK).body(Map.of(
                    "status", "IGNORED",
                    "message", "El contenido ya fue procesado con anterioridad (hash duplicado)"
            ));
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "status", "SUCCESS",
                "id", record.getId().toString(),
                "title", record.getTitle()
        ));
    }
}

