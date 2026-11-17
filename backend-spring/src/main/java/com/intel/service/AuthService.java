package com.intel.service;

import com.intel.config.JwtUtils;
import com.intel.dto.AuthResponseDTO;
import com.intel.dto.LoginRequestDTO;
import com.intel.model.User;
import com.intel.repository.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Servicio de autenticación web. Valida contraseñas encriptadas con BCrypt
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
}
