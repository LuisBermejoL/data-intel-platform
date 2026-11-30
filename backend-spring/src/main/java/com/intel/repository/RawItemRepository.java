package com.intel.repository;

import com.intel.model.RawItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA para la comprobación y deduplicación de contenido en bruto por hash SHA-256.
 */
@Repository
public interface RawItemRepository extends JpaRepository<RawItem, UUID> {
    
    Optional<RawItem> findByContentHash(String contentHash);
    
    // La ingesta comprueba existencia sin cargar el contenido completo de la muestra.
    boolean existsByContentHash(String contentHash);
}
