package com.intel.controller;

import com.intel.dto.AdminCreateUserDTO;
import com.intel.dto.AdminUpdateUserDTO;
import com.intel.dto.UserResponseDTO;
import com.intel.service.UserManagementService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador de Gestión de Base de Datos y Usuarios del Sistema.
 * Restringido exclusivamente al rol ROLE_ADMIN mediante Spring Security y anotación PreAuthorize.
 * Permite gestionar usuarios (listar, crear, editar, eliminar) y telemetría/mantenimiento de PostgreSQL.
 */
@RestController
@RequestMapping("/api/v1/admin/database")
@PreAuthorize("hasRole('ADMIN')")
public class DatabaseAdminController {

    private final JdbcTemplate jdbcTemplate;
    private final UserManagementService userManagementService;

    public DatabaseAdminController(JdbcTemplate jdbcTemplate, UserManagementService userManagementService) {
        this.jdbcTemplate = jdbcTemplate;
        this.userManagementService = userManagementService;
    }

    // El UUID del JWT permite que el servicio distinga la cuenta activa al borrar usuarios.
    private UUID extractUserId(Authentication auth) {
        if (auth != null && auth.getCredentials() instanceof String cred && !cred.isBlank()) {
            try {
                return UUID.fromString(cred);
            } catch (IllegalArgumentException ignored) {}
        }
        return null;
    }

    // ==========================================
    // GESTIÓN DE USUARIOS DE LA BASE DE DATOS
    // ==========================================

    // Los endpoints de usuarios validan el formulario y delegan unicidad, hash y permisos de borrado.
    @GetMapping("/users")
    public ResponseEntity<List<UserResponseDTO>> getAllUsers() {
        return ResponseEntity.ok(userManagementService.getAllUsers());
    }

    @GetMapping("/users/{id}")
    public ResponseEntity<UserResponseDTO> getUserById(@PathVariable UUID id) {
        return ResponseEntity.ok(userManagementService.getUserById(id));
    }

    @PostMapping("/users")
    public ResponseEntity<UserResponseDTO> createUser(@Valid @RequestBody AdminCreateUserDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userManagementService.createUser(dto));
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<UserResponseDTO> updateUser(@PathVariable UUID id, @Valid @RequestBody AdminUpdateUserDTO dto) {
        return ResponseEntity.ok(userManagementService.updateUser(id, dto));
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<Map<String, String>> deleteUser(@PathVariable UUID id, Authentication auth) {
        UUID currentAdminId = extractUserId(auth);
        userManagementService.deleteUser(id, currentAdminId);
        return ResponseEntity.ok(Map.of("status", "SUCCESS", "message", "Usuario eliminado de la base de datos correctamente."));
    }

    // ==========================================
    // TELEMETRÍA Y MANTENIMIENTO DE BASE DE DATOS
    // ==========================================

    /**
     * Retorna estadísticas detalladas de almacenamiento y conteo de tuplas en PostgreSQL.
     */
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getDatabaseStats() {
        Map<String, Object> stats = new HashMap<>();

        // Tamaño total de la base de datos
        String dbSize = jdbcTemplate.queryForObject(
                "SELECT pg_size_pretty(pg_database_size(current_database()))", String.class);
        stats.put("databaseSize", dbSize);

        // Las cifras de filas de pg_stat_user_tables son estimaciones del motor.
        // PostgreSQL formatea los tamaños con unidades para que la interfaz pueda mostrarlos.
        // Desglose por tabla: filas, tamaño de tabla e índices
        List<Map<String, Object>> tables = jdbcTemplate.queryForList("""
            SELECT 
                relname AS table_name,
                n_live_tup AS live_tuples,
                n_dead_tup AS dead_tuples,
                pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
                pg_size_pretty(pg_relation_size(relid)) AS data_size,
                pg_size_pretty(pg_indexes_size(relid)) AS index_size
            FROM pg_stat_user_tables
            ORDER BY n_live_tup DESC;
        """);
        stats.put("tables", tables);

        // Cuenta las conexiones de esta base, incluidas las sesiones que estén inactivas.
        // Conexiones activas a PostgreSQL
        Integer activeConnections = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()", Integer.class);
        stats.put("activeConnections", activeConnections);

        // Versión de PostgreSQL
        String pgVersion = jdbcTemplate.queryForObject("SELECT version()", String.class);
        stats.put("postgresVersion", pgVersion);

        return ResponseEntity.ok(stats);
    }

    /**
     * Ejecuta optimización de tablas y actualización de estadísticas de consulta (VACUUM ANALYZE).
     */
    @PostMapping("/maintenance/vacuum")
    public ResponseEntity<Map<String, String>> triggerVacuumAnalyze() {
        // Ejecuta VACUUM fuera de una transacción explícita y refresca estadísticas del planificador.
        jdbcTemplate.execute("VACUUM ANALYZE processed_records");
        jdbcTemplate.execute("VACUUM ANALYZE raw_items");
        jdbcTemplate.execute("VACUUM ANALYZE sources");
        jdbcTemplate.execute("VACUUM ANALYZE filter_rules");
        jdbcTemplate.execute("VACUUM ANALYZE app_users");

        return ResponseEntity.ok(Map.of(
                "status", "SUCCESS",
                "message", "Mantenimiento VACUUM ANALYZE ejecutado exitosamente en las tablas principales."
        ));
    }

    /**
     * Limpieza controlada de registros antiguos o tablas raw por parte del administrador.
     */
    @DeleteMapping("/records/cleanup")
    public ResponseEntity<Map<String, Object>> cleanupOldRawItems(@RequestParam(defaultValue = "100") int keepRecent) {
        // Conserva las últimas N muestras y cualquiera que ya tenga un análisis asociado.
        int deleted = jdbcTemplate.update("""
            DELETE FROM raw_items 
            WHERE id NOT IN (
                SELECT id FROM raw_items ORDER BY retrieved_at DESC LIMIT ?
            ) AND id NOT IN (
                SELECT raw_item_id FROM processed_records WHERE raw_item_id IS NOT NULL
            )
        """, keepRecent);

        return ResponseEntity.ok(Map.of(
                "status", "SUCCESS",
                "deletedCount", deleted,
                "message", "Se eliminaron " + deleted + " elementos brutos huérfanos o no asociados a análisis."
        ));
    }
}
