# Full-Stack Multi-Stage Dockerfile for Google Cloud Run (React TypeScript + Spring Boot 3 / Java 21)
# Serves both the React UI (/) and RESTful API (/api/v1/*) from a single container on $PORT (default 8080).

# Stage 1: Build React TypeScript static bundle
FROM node:22-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Embed built frontend into Spring Boot static resources and package executable JAR
FROM maven:3.9-eclipse-temurin-21 AS backend-build
WORKDIR /backend
COPY backend/pom.xml ./
RUN mvn -B dependency:go-offline
COPY backend/src ./src
RUN rm -rf src/main/resources/static && mkdir -p src/main/resources/static
COPY --from=frontend-build /frontend/dist/ ./src/main/resources/static/
RUN mvn -B package -DskipTests

# Stage 3: Minimal JRE 21 runtime tuned for Google Cloud Run (fast cold start & low memory)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=backend-build /backend/target/trainandrest-api-1.0.0.jar app.jar
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java -XX:MaxRAMPercentage=75.0 -XX:+UseSerialGC -Djava.security.egd=file:/dev/./urandom -jar /app/app.jar"]
