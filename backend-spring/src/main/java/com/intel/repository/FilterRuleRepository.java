package com.intel.repository;

import com.intel.model.FilterRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA para la gestión de reglas y palabras clave de pre-filtrado.
 * Soporta consulta global (worker) y multi-tenant (usuario o global).
 */
@Repository
public interface FilterRuleRepository extends JpaRepository<FilterRule, UUID> {
    
    /**
     * Reglas globales activas (para el worker).
     */
    List<FilterRule> findAllByIsActiveTrueAndUserIdIsNull();
    
    // Consulta derivada para seleccionar reglas por su categoría declarada.
    List<FilterRule> findByCategory(String category);

    /**
     * Reglas visibles para un usuario: globales (userId IS NULL) o creadas por él.
     */
    @Query("SELECT r FROM FilterRule r WHERE r.userId IS NULL OR r.userId = :userId ORDER BY r.createdAt DESC")
    List<FilterRule> findGlobalAndUserRules(@Param("userId") UUID userId);

    // Listado administrativo global ordenado por fecha de creación descendente.
    List<FilterRule> findAllByOrderByCreatedAtDesc();
}
