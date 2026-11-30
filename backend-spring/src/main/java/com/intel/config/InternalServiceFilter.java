package com.intel.config;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

@Component
public class InternalServiceFilter extends OncePerRequestFilter {

    @Value("${app.security.service-token-secret}")
    private String expectedTokenSecret;

    @PostConstruct
    public void validateSecretStrength() {
        if (expectedTokenSecret == null || expectedTokenSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("SERVICE_TOKEN_SECRET debe tener al menos 32 bytes de longitud.");
        }
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // El secreto de servicio autentica al worker exclusivamente en la API interna.
        String path = request.getRequestURI();
        if (path.startsWith("/api/v1/internal/")) {
            String clientToken = request.getHeader("X-Service-Token");

            if (clientToken != null && !clientToken.isEmpty() && secureTokenCompare(clientToken, expectedTokenSecret)) {
                var auth = new UsernamePasswordAuthenticationToken(
                        "internal-worker",
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_INTERNAL_WORKER"))
                );
                SecurityContextHolder.getContext().setAuthentication(auth);
            // Una credencial interna inválida corta la solicitud antes de los controladores.
            } else {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"error\": \"Unauthorized: Invalid or missing X-Service-Token\"}");
                return;
            }
        }
        filterChain.doFilter(request, response);
    }

    // Compara los bytes de los secretos sin salir al detectar el primer carácter distinto.
    private boolean secureTokenCompare(String a, String b) {
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.UTF_8),
                b.getBytes(StandardCharsets.UTF_8)
        );
    }
}
