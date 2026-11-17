package com.intel.service;

import com.intel.dto.CreateRuleDTO;
import com.intel.dto.CreateSourceDTO;
import com.intel.model.FilterRule;
import com.intel.model.Source;
import com.intel.repository.FilterRuleRepository;
import com.intel.repository.SourceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Servicio de administración de orígenes web y directivas de filtrado heurístico.
 */
@Service
public class RuleService {

    private final FilterRuleRepository ruleRepository;
    private final SourceRepository sourceRepository;

    public RuleService(FilterRuleRepository ruleRepository, SourceRepository sourceRepository) {
        this.ruleRepository = ruleRepository;
        this.sourceRepository = sourceRepository;
    }

    // Reglas de filtrado
    @Transactional(readOnly = true)
    public List<FilterRule> getAllRules() {
        return ruleRepository.findAll();
    }

    @Transactional
    public FilterRule createRule(CreateRuleDTO dto) {
        FilterRule rule = new FilterRule(dto.keyword().trim(), dto.category(), dto.weight());
        return ruleRepository.save(rule);
    }

    @Transactional
    public boolean deleteRule(UUID id) {
        if (ruleRepository.existsById(id)) {
            ruleRepository.deleteById(id);
            return true;
        }
        return false;
    }

    // Fuentes de extracción
    @Transactional(readOnly = true)
    public List<Source> getAllSources() {
        return sourceRepository.findAll();
    }

    @Transactional
    public Source createSource(CreateSourceDTO dto) {
        Source source = new Source(dto.name().trim(), dto.urlOrigin().trim(), dto.sourceType(), dto.pollFrequencyMinutes());
        return sourceRepository.save(source);
    }

    @Transactional
    public boolean deleteSource(UUID id) {
        if (sourceRepository.existsById(id)) {
            sourceRepository.deleteById(id);
            return true;
        }
        return false;
    }
}
