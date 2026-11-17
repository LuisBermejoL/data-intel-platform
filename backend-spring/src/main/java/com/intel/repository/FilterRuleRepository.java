package com.intel.repository;

import com.intel.model.FilterRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA para la gestión de reglas y palabras clave de pre-filtrado.
 */
@Repository
public interface FilterRuleRepository extends JpaRepository<FilterRule, UUID> {
    
    List<FilterRule> findAllByIsActiveTrue();
    
    List<FilterRule> findByCategory(String category);
}
