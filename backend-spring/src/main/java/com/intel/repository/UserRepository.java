package com.intel.repository;

import com.intel.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

/**
 * Repositorio Spring Data JPA para la autenticación y control de acceso de usuarios.
 */
@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    
    // Busca la entidad para validar credenciales, incluido el hash persistido.
    Optional<User> findByUsername(String username);
    
    Optional<User> findByEmail(String email);
    
    // Sirve para comprobar unicidad antes de guardar sin cargar la entidad completa.
    boolean existsByUsername(String username);
    
    boolean existsByEmail(String email);
}
