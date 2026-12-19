# The production image: the backend's jar, serving the built frontend from its static resources.
# Every base image is pinned by digest in stack.versions.yaml; `check-versions` fails when this
# file disagrees.

# 1. The frontend's static files.
FROM node:22.22.3-bookworm-slim@sha256:e21fc383b50d5347dc7a9f1cae45b8f4e2f0d39f7ade28e4eef7d2934522b752 AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
# Each download is tried up to three times: a registry can refuse one request for a moment.
RUN for i in 1 2 3; do npm ci --no-audit --no-fund && exit 0; sleep $((i * 10)); done; exit 1
COPY design /src/design
COPY frontend/ ./
RUN npx vite build

# 2. The backend's jar, with the frontend inside it.
FROM maven:3.9.16-amazoncorretto-25@sha256:1a15a026421093fa86053b17b116ede95acfa28346e5cf3e154943bc01db7119 AS backend
WORKDIR /src/backend
COPY backend/pom.xml ./
RUN for i in 1 2 3; do mvn -B -q dependency:go-offline && exit 0; sleep $((i * 10)); done; exit 1
COPY backend/src ./src
COPY --from=frontend /src/frontend/dist ./src/main/resources/static
RUN mvn -B -q package -DskipTests && cp target/*.jar /app.jar

# 3. The runtime: the JDK and the jar, run as a user that is not root.
FROM amazoncorretto:25.0.5@sha256:168774a60dd6389732c9f99e04818cd9cd00985f26fd6b28f58dc15fdc336d76
WORKDIR /app
COPY --from=backend /app.jar /app/app.jar
USER 1001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
