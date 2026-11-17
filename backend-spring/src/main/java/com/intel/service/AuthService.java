package com.intel.service;

import com.intel.config.JwtUtils;
import com.intel.dto.AuthResponseDTO;
import com.intel.dto.LoginRequestDTO;
import com.intel.dto.RegisterRequestDTO;
import com.intel.model.User;
import com.intel.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Servicio de autenticación y registro web. Valida contraseñas encriptadas con BCrypt
 * y genera tokens firmados con HMAC-SHA512.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtils jwtUtils) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtils = jwtUtils;
    }

    @Transactional(readOnly = true)
    public AuthResponseDTO authenticate(LoginRequestDTO dto) {
        User user = userRepository.findByUsername(dto.username())
                .orElseThrow(() -> new BadCredentialsException("Credenciales incorrectas"));

        if (!user.getIsEnabled()) {
            throw new BadCredentialsException("La cuenta de usuario se encuentra deshabilitada");
        }

        if (!passwordEncoder.matches(dto.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Credenciales incorrectas");
        }

        String token = jwtUtils.generateToken(user.getId(), user.getUsername(), user.getRole());

        return new AuthResponseDTO(
                token,
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getRole()
        );
    }

    /**
     * Registro público de nuevos usuarios con rol no privilegiado (ROLE_ANALYST).
     * Previene duplicidad de username o email y cifra la contraseña con BCrypt (cost factor 12).
     */
    @Transactional
    public AuthResponseDTO register(RegisterRequestDTO dto) {
        if (userRepository.existsByUsername(dto.username().trim())) {
            throw new IllegalArgumentException("El nombre de usuario '" + dto.username() + "' ya está registrado");
        }
        if (userRepository.existsByEmail(dto.email().trim().toLowerCase())) {
            throw new IllegalArgumentException("El correo electrónico '" + dto.email() + "' ya está en uso");
        }

        User newUser = new User(
                dto.username().trim(),
                dto.email().trim().toLowerCase(),
                passwordEncoder.encode(dto.password()),
                "ROLE_ANALYST"
        );

        User savedUser = userRepository.save(newUser);

        String token = jwtUtils.generateToken(savedUser.getId(), savedUser.getUsername(), savedUser.getRole());

        return new AuthResponseDTO(
                token,
                savedUser.getId(),
                savedUser.getUsername(),
                savedUser.getEmail(),
                savedUser.getRole()
        );
    }
}
