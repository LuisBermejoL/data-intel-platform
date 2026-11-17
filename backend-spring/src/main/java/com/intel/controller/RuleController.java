package com.intel.controller;

import com.intel.dto.CreateRuleDTO;
import com.intel.dto.CreateSourceDTO;
import com.intel.model.FilterRule;
import com.intel.model.Source;
import com.intel.service.RuleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Controlador de gestión administrativa para fuentes de extracción y reglas de filtrado.
 * La consulta está abierta a analistas y administradores; la creación y eliminación a ROLE_ADMIN.
 */
@RestController
@RequestMapping("/api/v1")
public class RuleController {

    private final RuleService ruleService;

    public RuleController(RuleService ruleService) {
        this.ruleService = ruleService;
    }

    // Endpoints de reglas (/api/v1/rules)
    @GetMapping("/rules")
    public ResponseEntity<List<FilterRule>> getRules() {
        return ResponseEntity.ok(ruleService.getAllRules());
    }

    @PostMapping("/rules")
    public ResponseEntity<FilterRule> createRule(@Valid @RequestBody CreateRuleDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ruleService.createRule(dto));
    }

    @DeleteMapping("/rules/{id}")
    public ResponseEntity<Void> deleteRule(@PathVariable UUID id) {
        return ruleService.deleteRule(id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    // Endpoints de fuentes (/api/v1/sources)
    @GetMapping("/sources")
    public ResponseEntity<List<Source>> getSources() {
        return ResponseEntity.ok(ruleService.getAllSources());
    }

    @PostMapping("/sources")
    public ResponseEntity<Source> createSource(@Valid @RequestBody CreateSourceDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ruleService.createSource(dto));
    }

    @DeleteMapping("/sources/{id}")
    public ResponseEntity<Void> deleteSource(@PathVariable UUID id) {
        return ruleService.deleteSource(id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
