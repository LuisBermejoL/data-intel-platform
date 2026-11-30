package com.intel.service;

import com.intel.dto.AdminCreateUserDTO;
import com.intel.dto.AdminUpdateUserDTO;
import com.intel.dto.UserResponseDTO;
import com.intel.model.User;
import com.intel.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Servicio de administración y gestión CRUD de usuarios de la base de datos.
 * Exclusivo para administradores.
 */
@Service
public class UserManagementService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserManagementService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UserResponseDTO> getAllUsers() {
        // La conversión a DTO limita cada respuesta a los datos de perfil y estado.
        return userRepository.findAll().stream()
                .map(this::mapToDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserResponseDTO getUserById(UUID id) {
        return userRepository.findById(id)
                .map(this::mapToDTO)
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado con ID: " + id));
    }

    @Transactional
    public UserResponseDTO createUser(AdminCreateUserDTO dto) {
        // Comprueba duplicados sobre los valores que se van a persistir. El rol lo elige el administrador.
        if (userRepository.existsByUsername(dto.username().trim())) {
            throw new IllegalArgumentException("El nombre de usuario '" + dto.username() + "' ya existe.");
        }
        if (userRepository.existsByEmail(dto.email().trim().toLowerCase())) {
            throw new IllegalArgumentException("El correo '" + dto.email() + "' ya está registrado.");
        }

        User user = new User(
                dto.username().trim(),
                dto.email().trim().toLowerCase(),
                passwordEncoder.encode(dto.password()),
                dto.role()
        );
        if (dto.isEnabled() != null) {
            user.setIsEnabled(dto.isEnabled());
        }

        return mapToDTO(userRepository.save(user));
    }

    @Transactional
    public UserResponseDTO updateUser(UUID id, AdminUpdateUserDTO dto) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado con ID: " + id));

        // Validar unicidad si cambia username
        if (!user.getUsername().equalsIgnoreCase(dto.username().trim()) &&
                userRepository.existsByUsername(dto.username().trim())) {
            throw new IllegalArgumentException("El nombre de usuario '" + dto.username() + "' ya está en uso.");
        }

        // Validar unicidad si cambia email
        if (!user.getEmail().equalsIgnoreCase(dto.email().trim().toLowerCase()) &&
                userRepository.existsByEmail(dto.email().trim().toLowerCase())) {
            throw new IllegalArgumentException("El correo electrónico '" + dto.email() + "' ya está en uso.");
        }

        user.setUsername(dto.username().trim());
        user.setEmail(dto.email().trim().toLowerCase());
        user.setRole(dto.role());

        if (dto.isEnabled() != null) {
            user.setIsEnabled(dto.isEnabled());
        }

        // Una contraseña omitida o en blanco conserva el hash previo.
        // Actualizar contraseña si se proporcionó una nueva
        if (dto.password() != null && !dto.password().isBlank()) {
            if (dto.password().trim().length() < 8) {
                throw new IllegalArgumentException("La nueva contraseña debe tener al menos 8 caracteres.");
            }
            user.setPasswordHash(passwordEncoder.encode(dto.password().trim()));
        }

        return mapToDTO(userRepository.save(user));
    }

    @Transactional
    public void deleteUser(UUID id, UUID currentAdminId) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado con ID: " + id));

        // Prevenir auto-eliminación accidental del administrador logueado
        if (currentAdminId != null && user.getId().equals(currentAdminId)) {
            throw new IllegalArgumentException("No puedes eliminar tu propia cuenta de administrador en sesión.");
        }

        // Prevenir eliminar la cuenta raíz por defecto
        if ("admin".equalsIgnoreCase(user.getUsername())) {
            throw new IllegalArgumentException("No está permitido eliminar la cuenta de administrador principal.");
        }

        userRepository.delete(user);
    }

    // Las respuestas administrativas usan un contrato separado que mantiene el hash en la entidad.
    private UserResponseDTO mapToDTO(User u) {
        return new UserResponseDTO(
                u.getId(),
                u.getUsername(),
                u.getEmail(),
                u.getRole(),
                u.getIsEnabled(),
                u.getCreatedAt()
        );
    }
}
