package com.intel.repository;

import com.intel.model.Source;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA para la gestión de fuentes de extracción web.
 */
@Repository
public interface SourceRepository extends JpaRepository<Source, UUID> {
    
    Optional<Source> findByUrlOrigin(String urlOrigin);
    
    List<Source> findAllByIsActiveTrue();
}
