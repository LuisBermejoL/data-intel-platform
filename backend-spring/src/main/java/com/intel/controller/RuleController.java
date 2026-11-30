package com.intel.controller;

import com.intel.dto.CreateRuleDTO;
import com.intel.dto.CreateSourceDTO;
import com.intel.model.FilterRule;
import com.intel.model.Source;
import com.intel.service.RuleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Controlador de gestión para fuentes de extracción y reglas de filtrado.
 * Admite multi-tenant: analistas operan en su ámbito privado, administradores en global y general.
 */
@RestController
@RequestMapping("/api/v1")
public class RuleController {

    private final RuleService ruleService;

    public RuleController(RuleService ruleService) {
        this.ruleService = ruleService;
    }

    // La identidad usada para decidir propiedad procede del JWT ya verificado.
    private UUID extractUserId(Authentication auth) {
        if (auth != null && auth.getCredentials() instanceof String cred && !cred.isBlank()) {
            try {
                return UUID.fromString(cred);
            } catch (IllegalArgumentException ignored) {}
        }
        return null;
    }

    private boolean checkIsAdmin(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }

    // Endpoints de reglas (/api/v1/rules)
    // Las operaciones con reglas delegan la visibilidad y el borrado al servicio.
    @GetMapping("/rules")
    public ResponseEntity<List<FilterRule>> getRules(Authentication auth) {
        UUID userId = extractUserId(auth);
        boolean isAdmin = checkIsAdmin(auth);
        return ResponseEntity.ok(ruleService.getRulesForUser(userId, isAdmin));
    }

    @PostMapping("/rules")
    public ResponseEntity<FilterRule> createRule(@Valid @RequestBody CreateRuleDTO dto, Authentication auth) {
        UUID userId = extractUserId(auth);
        boolean isAdmin = checkIsAdmin(auth);
        return ResponseEntity.status(HttpStatus.CREATED).body(ruleService.createRule(dto, userId, isAdmin));
    }

    @DeleteMapping("/rules/{id}")
    public ResponseEntity<Void> deleteRule(@PathVariable UUID id, Authentication auth) {
        UUID userId = extractUserId(auth);
        boolean isAdmin = checkIsAdmin(auth);
        return ruleService.deleteRule(id, userId, isAdmin) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    // Endpoints de fuentes (/api/v1/sources)
    // Las operaciones con fuentes reutilizan el mismo criterio de rol y propiedad.
    @GetMapping("/sources")
    public ResponseEntity<List<Source>> getSources(Authentication auth) {
        UUID userId = extractUserId(auth);
        boolean isAdmin = checkIsAdmin(auth);
        return ResponseEntity.ok(ruleService.getSourcesForUser(userId, isAdmin));
    }

    @PostMapping("/sources")
    public ResponseEntity<Source> createSource(@Valid @RequestBody CreateSourceDTO dto, Authentication auth) {
        UUID userId = extractUserId(auth);
        boolean isAdmin = checkIsAdmin(auth);
        return ResponseEntity.status(HttpStatus.CREATED).body(ruleService.createSource(dto, userId, isAdmin));
    }

    @DeleteMapping("/sources/{id}")
    public ResponseEntity<Void> deleteSource(@PathVariable UUID id, Authentication auth) {
        UUID userId = extractUserId(auth);
        boolean isAdmin = checkIsAdmin(auth);
        return ruleService.deleteSource(id, userId, isAdmin) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
