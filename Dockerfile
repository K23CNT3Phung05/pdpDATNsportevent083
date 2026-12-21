# Dong goi ca web (React) va may chu (Spring Boot) thanh 1 container de dua len may chu dam may.
# Bien moi truong can dat tren dich vu: DB_URL, DB_USERNAME, DB_PASSWORD, GEMINI_API_KEY (PORT do dich vu tu cap).

# 1) Build giao dien React
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2) Build file jar Spring Boot (kem giao dien vua build)
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml ./
COPY backend ./backend
COPY --from=web /app/frontend/dist ./frontend/dist
RUN mvn -q -DskipTests package

# 3) Chay
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/DANTsportevent083-0.0.1-SNAPSHOT.jar app.jar
ENV PORT=8080 TZ=Asia/Ho_Chi_Minh
EXPOSE 8080
CMD ["sh", "-c", "java -Xmx384m -jar app.jar"]
