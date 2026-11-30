package com.intel.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Configuración central de seguridad (Spring Security 6.3+).
 * Establece arquitectura Stateless, filtros en cadena para token interno y JWT web,
 * cabeceras de blindaje HTTP (CSP, anti-Clickjacking) y reglas estrictas de CORS.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final InternalServiceFilter internalServiceFilter;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(InternalServiceFilter internalServiceFilter, JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.internalServiceFilter = internalServiceFilter;
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        // Las credenciales viajan en cabeceras. La API prescinde de sesión HTTP y de tokens CSRF.
        return http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(headers -> headers
                .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'self'"))
                .frameOptions(fo -> fo.deny())
            )
            // Spring evalúa las reglas de acceso en orden y aplica la primera coincidencia.
            .authorizeHttpRequests(auth -> auth
                // Rutas públicas de autenticación y comprobación de estado
                .requestMatchers("/api/v1/auth/**").permitAll()
                .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                .requestMatchers("/actuator/**").hasRole("ADMIN")
                .requestMatchers("/error").permitAll()
                
                // Ruta protegida exclusiva para el Worker de Python
                .requestMatchers("/api/v1/internal/**").hasAuthority("ROLE_INTERNAL_WORKER")

                // Administración de Base de Datos EXCLUSIVA para ROLE_ADMIN
                .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                
                // Gestión de reglas y fuentes: tanto analistas como administradores pueden gestionar (con lógica multi-tenant)
                .requestMatchers(HttpMethod.POST, "/api/v1/rules/**", "/api/v1/sources/**").hasAnyRole("ADMIN", "ANALYST")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/rules/**", "/api/v1/sources/**").hasAnyRole("ADMIN", "ANALYST")
                
                // Visualización y dashboards para analistas y administradores autenticados
                .requestMatchers("/api/v1/records/**", "/api/v1/metrics/**", "/api/v1/rules/**", "/api/v1/sources/**")
                    .hasAnyRole("ANALYST", "ADMIN")
                    
                .anyRequest().authenticated()
            )
            .exceptionHandling(eh -> eh
                .authenticationEntryPoint(new org.springframework.security.web.authentication.HttpStatusEntryPoint(org.springframework.http.HttpStatus.UNAUTHORIZED))
            )
            // Establece la identidad del worker o del navegador antes de autorizar la ruta.
            .addFilterBefore(internalServiceFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
            .build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        // Permite desarrollo local con frontend y API en puertos diferentes.
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of("http://localhost*", "http://127.0.0.1*"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Service-Token"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        // El factor de coste se usa al obtener el hash de cada contraseña nueva.
        return new BCryptPasswordEncoder(12);
    }
}

