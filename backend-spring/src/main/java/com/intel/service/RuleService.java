package com.intel.service;

import com.intel.dto.CreateRuleDTO;
import com.intel.dto.CreateSourceDTO;
import com.intel.model.FilterRule;
import com.intel.model.Source;
import com.intel.repository.FilterRuleRepository;
import com.intel.repository.SourceRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Servicio de administración de orígenes web y directivas de filtrado heurístico.
 * Implementa multi-tenancy:
 * - ADMIN: puede crear reglas/fuentes globales (userId = null) y gestionar cualquiera.
 * - ANALYST: solo puede ver globales + propias, y crear/eliminar exclusivamente sus propias reglas y fuentes.
 */
@Service
public class RuleService {

    private final FilterRuleRepository ruleRepository;
    private final SourceRepository sourceRepository;

    public RuleService(FilterRuleRepository ruleRepository, SourceRepository sourceRepository) {
        this.ruleRepository = ruleRepository;
        this.sourceRepository = sourceRepository;
    }

    // El administrador puede ver todas las reglas. El analista ve las globales y las propias.
    // Reglas de filtrado
    @Transactional(readOnly = true)
    public List<FilterRule> getRulesForUser(UUID userId, boolean isAdmin) {
        if (isAdmin || userId == null) {
            return ruleRepository.findAllByOrderByCreatedAtDesc();
        }
        return ruleRepository.findGlobalAndUserRules(userId);
    }

    @Transactional
    public FilterRule createRule(CreateRuleDTO dto, UUID userId, boolean isAdmin) {
        FilterRule rule = new FilterRule(dto.keyword().trim(), dto.category(), dto.weight());
        // Si no es admin, asignamos obligatoriamente su userId (regla privada)
        if (!isAdmin) {
            rule.setUserId(userId);
        } else {
            // El admin crea reglas globales por defecto
            rule.setUserId(null);
        }
        return ruleRepository.save(rule);
    }

    @Transactional
    public boolean deleteRule(UUID id, UUID userId, boolean isAdmin) {
        // El borrado aplica permisos distintos a los de visibilidad y devuelve false si falta el UUID.
        return ruleRepository.findById(id).map(rule -> {
            // Un admin puede borrar cualquier regla; un analista solo la suya propia
            if (!isAdmin && (rule.getUserId() == null || !rule.getUserId().equals(userId))) {
                throw new AccessDeniedException("No tienes permisos para eliminar una regla global o de otro usuario");
            }
            ruleRepository.delete(rule);
            return true;
        }).orElse(false);
    }

    // Las fuentes siguen las mismas reglas de visibilidad. Solo las globales activas llegan al worker.
    // Fuentes de extracción
    @Transactional(readOnly = true)
    public List<Source> getSourcesForUser(UUID userId, boolean isAdmin) {
        if (isAdmin || userId == null) {
            return sourceRepository.findAllByOrderByCreatedAtDesc();
        }
        return sourceRepository.findGlobalAndUserSources(userId);
    }

    @Transactional
    public Source createSource(CreateSourceDTO dto, UUID userId, boolean isAdmin) {
        // La URL identifica la fuente de forma única. Se guarda el tipo y el intervalo configurados.
        Source source = new Source(dto.name().trim(), dto.urlOrigin().trim(), dto.sourceType(), dto.pollFrequencyMinutes());
        // Si no es admin, es una fuente privada
        if (!isAdmin) {
            source.setUserId(userId);
        } else {
            source.setUserId(null);
        }
        return sourceRepository.save(source);
    }

    @Transactional
    public boolean deleteSource(UUID id, UUID userId, boolean isAdmin) {
        // La autorización se comprueba sobre el propietario persistido de la fuente.
        return sourceRepository.findById(id).map(source -> {
            // Un admin puede borrar cualquier fuente; un analista solo la suya propia
            if (!isAdmin && (source.getUserId() == null || !source.getUserId().equals(userId))) {
                throw new AccessDeniedException("No tienes permisos para eliminar una fuente global o de otro usuario");
            }
            sourceRepository.delete(source);
            return true;
        }).orElse(false);
    }
}
