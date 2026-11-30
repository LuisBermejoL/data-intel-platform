package com.intel.repository;

import com.intel.model.ProcessedRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA con consultas nativas optimizadas sobre el índice GIN Full-Text de PostgreSQL.
 */
@Repository
public interface ProcessedRecordRepository extends JpaRepository<ProcessedRecord, UUID> {

    // Spring Data genera la consulta exacta por categoría y aplica la paginación.
    Page<ProcessedRecord> findByCategory(String category, Pageable pageable);

    /**
     * Búsqueda instantánea Full-Text en español utilizando el índice GIN sobre search_vector.
     */
    @Query(value = """
        SELECT * FROM processed_records
        WHERE search_vector @@ plainto_tsquery('spanish', :query)
        ORDER BY ts_rank(search_vector, plainto_tsquery('spanish', :query)) DESC, relevance_score DESC
        """,
        countQuery = """
        SELECT count(*) FROM processed_records
        WHERE search_vector @@ plainto_tsquery('spanish', :query)
        """,
        nativeQuery = true)
    Page<ProcessedRecord> searchFullText(@Param("query") String query, Pageable pageable);

    /**
     * Búsqueda combinada: filtro de categoría + texto completo.
     */
    @Query(value = """
        SELECT * FROM processed_records
        WHERE category = :category AND search_vector @@ plainto_tsquery('spanish', :query)
        ORDER BY ts_rank(search_vector, plainto_tsquery('spanish', :query)) DESC, relevance_score DESC
        """,
        countQuery = """
        SELECT count(*) FROM processed_records
        WHERE category = :category AND search_vector @@ plainto_tsquery('spanish', :query)
        """,
        nativeQuery = true)
    Page<ProcessedRecord> searchFullTextAndCategory(@Param("query") String query, @Param("category") String category, Pageable pageable);

    /**
     * Métricas agregadas para el dashboard: desglose por categoría y conteo total.
     */
    @Query(value = """
        SELECT category, count(*) as count, avg(relevance_score) as avg_score
        FROM processed_records
        GROUP BY category
        """, nativeQuery = true)
    List<Map<String, Object>> getCategoryMetrics();
}
