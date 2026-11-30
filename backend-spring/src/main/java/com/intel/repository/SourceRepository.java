package com.intel.repository;

import com.intel.model.Source;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA para la gestión de fuentes de extracción web.
 * Soporta consulta global (worker) y multi-tenant (usuario o global).
 */
@Repository
public interface SourceRepository extends JpaRepository<Source, UUID> {
    
    // Resuelve la fuente persistida por la URL recibida durante la ingesta.
    Optional<Source> findByUrlOrigin(String urlOrigin);
    
    /**
     * Fuentes globales activas (para el worker).
     */
    List<Source> findAllByIsActiveTrueAndUserIdIsNull();

    /**
     * Fuentes visibles para un usuario: globales (userId IS NULL) o creadas por él.
     */
    @Query("SELECT s FROM Source s WHERE s.userId IS NULL OR s.userId = :userId ORDER BY s.createdAt DESC")
    List<Source> findGlobalAndUserSources(@Param("userId") UUID userId);

    /**
     * Todas las fuentes si es admin o búsqueda general.
     */
    List<Source> findAllByOrderByCreatedAtDesc();
}
