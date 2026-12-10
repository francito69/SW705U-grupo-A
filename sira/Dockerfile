# Imagen única de demostración: compila el frontend y lo sirve la API.
FROM node:22-alpine AS frontend
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY --from=frontend /web/dist frontend/dist
RUN useradd --create-home sira && mkdir datos && chown sira datos
USER sira
ENV APP_VERSION=0.2.0 DATABASE_URL=sqlite:////app/datos/sira.db SIRA_ARCHIVOS_DIR=/app/datos/archivos SIRA_MODO_DEMO=1
EXPOSE 8000
CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
