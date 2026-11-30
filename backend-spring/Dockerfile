# Fase 1: Compilación Maven en multi-stage
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app
COPY pom.xml .
# Descarga de dependencias en capa cacheada
RUN mvn dependency:go-offline -B
COPY src ./src
# Empaqueta el JAR ejecutable que la etapa final copiará al entorno Java de ejecución.
RUN mvn clean package -DskipTests

# Fase 2: Runtime ligero y seguro con usuario no-root
FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar

RUN chown -R appuser:appgroup /app
USER appuser

EXPOSE 8080

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
