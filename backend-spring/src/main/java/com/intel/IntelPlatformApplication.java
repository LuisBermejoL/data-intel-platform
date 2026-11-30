package com.intel;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class IntelPlatformApplication {
    // Spring carga la configuración y descubre los componentes del paquete com.intel.
    public static void main(String[] args) {
        SpringApplication.run(IntelPlatformApplication.class, args);
    }
}
