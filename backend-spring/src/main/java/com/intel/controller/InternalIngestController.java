package com.intel.controller;

import com.intel.dto.IngestRecordDTO;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/internal")
public class InternalIngestController {

    @GetMapping("/rules")
    public ResponseEntity<Map<String, Object>> getActiveRulesAndSources() {
        // En producción se consumen de la capa de servicio (RuleService / SourceService)
        var mockSources = List.of(
            Map.of("url", "https://news.ycombinator.com", "isActive", true)
        );
        var mockRules = List.of(
            Map.of("keyword", "intelligence", "isActive", true),
            Map.of("keyword", "security", "isActive", true)
        );
        return ResponseEntity.ok(Map.of(
            "sources", mockSources,
            "rules", mockRules
        ));
    }

    @PostMapping("/ingest")
    public ResponseEntity<Map<String, String>> ingestProcessedRecord(@Valid @RequestBody IngestRecordDTO dto) {
        // Se valida automáticamente mediante JSR-380 y se delega en IngestService
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
            "status", "SUCCESS",
            "message", "Registro recibido y validado correctamente"
        ));
    }
}
