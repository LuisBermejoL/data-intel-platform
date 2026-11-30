package com.intel.controller;

import com.intel.dto.RecordResponseDTO;
import com.intel.service.RecordSearchService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST para el consumo de la SPA de Angular.
 * Permite paginación reactiva, búsqueda instantánea Full-Text y consulta de métricas.
 */
@RestController
@RequestMapping("/api/v1")
public class RecordsController {

    private final RecordSearchService searchService;

    public RecordsController(RecordSearchService searchService) {
        this.searchService = searchService;
    }

    /**
     * Búsqueda paginada con ordenación predeterminada por fecha de procesamiento descendente.
     */
    // Devuelve una página de resultados. El índice de página empieza en cero.
    @GetMapping("/records")
    public ResponseEntity<Page<RecordResponseDTO>> getRecords(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @PageableDefault(size = 20, sort = "processedAt", direction = Sort.Direction.DESC) Pageable pageable) {

        return ResponseEntity.ok(searchService.findRecords(search, category, pageable));
    }

    /**
     * Detalle específico de un registro para el modal comparativo de Angular.
     */
    // El identificador corresponde al análisis ya procesado.
    @GetMapping("/records/{id}")
    public ResponseEntity<RecordResponseDTO> getRecordById(@PathVariable UUID id) {
        return searchService.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Endpoint de agregación para el Dashboard Ejecutivo (distribución por categorías y medias).
     */
    // Entrega los totales y la relevancia media por categoría para los gráficos.
    @GetMapping("/metrics/dashboard")
    public ResponseEntity<List<Map<String, Object>>> getDashboardMetrics() {
        return ResponseEntity.ok(searchService.getMetrics());
    }
}
