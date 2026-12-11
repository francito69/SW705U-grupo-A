# Registro de cambios (CHANGELOG) — SIRA (Clínica San Rafael S.A.C.)

Todas las versiones relevantes del sistema SIRA se documentan en este archivo siguiendo el formato Keep a Changelog y Versionado Semántico.

## [No publicado]

### Agregado
- **M5 Reportes Gerenciales (HU-13):** Tablero de Gerencia con ocupación por consultorio, tiempo de espera, inasistencia y facturación por convenio, filtrado por fechas, especialidades y convenios (`GET /api/v1/reportes/indicadores`), e índices por fecha en `citas` y `facturas`.
- **M6 Portal del Paciente (HU-14):** El paciente crea su acceso, reserva y cancela citas sobre la agenda real, y consulta sus resultados, historial y recetas (`/api/v1/portal`). Agrega el rol `PACIENTE` y la columna `pacientes.id_usuario`.
- **Agenda de Admisión:** Aviso con las reservas próximas del portal, etiqueta «Portal web» y actualización automática cada 15 segundos.

### Cambiado
- Los importes en soles se muestran con separador de miles en todas las pantallas.
- Las fotos del portal pasan de PNG a WebP (de 4.4 MB a 250 kB).

### Corregido
- Botones del encabezado alineados con el buscador y la fecha en Pacientes y Agenda, y bordes completos en la columna Acciones de Agenda y Consultas.

## [0.2.0] - 2026-12-02
Incremento del Sprint 2: integración de módulos (M1–M4), recordatorio de citas 24 horas antes (HU-07), pruebas de aceptación y de sistema, corrección de defectos D1–D4 y preparación de despliegue de demostración.

### Agregado
- **HU-07:** Servicio de recordatorios de citas 24 horas antes (`sira/backend/citas.py`, `notificaciones.py`, `recordatorios.py`) con canal por defecto `SMS` (`SC-02`) e idempotencia ante ciclos repetidos (PR #14).
- **HU-03a / HU-03b:** Validación estricta de DNI de 8 dígitos y cálculo de edad cumplida con TDD (PR #8, PR #9).
- **HU-02:** Integración del flujo cita–triaje–atención con horizonte de 90 días (PR #10).
- **T-01:** Umbral obligatorio de 90 % de cobertura con ramas en CI (`.github/workflows/ci.yml`) y plantilla de solicitudes de cambio (PR #11, PR #12).
- **M3 Laboratorio e Imágenes (HU-09, HU-10):** Bandeja de órdenes, toma de muestra, carga de resultados PDF/JPG y aviso al médico (PR #18).
- **M4 Facturación por convenio (HU-11):** Cálculo de liquidación, copagos por EPS/SOAT/Particular, emisión de comprobantes y cuentas por cobrar (PR #22).
- **Frontend web SIRA (React + Vite):** Pantallas de pacientes, agenda, triaje, consulta, HCE, laboratorio y facturación (PR #17, PR #19).
- **Pruebas de aceptación y de sistema:** Marcadores `aceptacion` y `sistema` en `sira/pytest.ini`, escenarios Dado/Cuando/Entonces (`AC-01` a `AC-05`) en `sira/tests/test_aceptacion.py` y flujo completo de punta a punta en `sira/tests/test_sistema.py` (PR #23).
- **Despliegue de demostración y prueba de humo:** Endpoint `GET /salud` con versión por variable de entorno `APP_VERSION`, plantilla `sira/.env.example` sin secretos, separación de dependencias en `sira/requirements.txt` / `requirements-dev.txt`, `sira/Dockerfile` y script `sira/scripts/humo.py` (PR #20, PR #25).
- **Métricas del Sprint 2:** Scripts y datos finales en `metricas/sprint2.csv`, `metricas/prs.csv`, `metricas/metricas_corte.py` y `metricas/tiempo_ciclo.py`.

### Corregido
- **D1:** Rechazo consistente de DNI inválido en registro de pacientes (PR #8).
- **D2:** Validación del horizonte máximo de 90 días al agendar citas (PR #10).
- **D3:** Cálculo exacto de edad cumplida en el límite del cumpleaños (PR #9).
- **Observaciones de laboratorio y consulta:** Aviso de alergia, bandeja filtrada por médico y zona horaria de toma de muestra (PR #21).
- **D4:** Protección contra borrado físico (RNF-004) en las tablas `facturas` y `factura_detalle` mediante triggers en `sira/backend/modulos/ddl.py`, verificado con la prueba de regresión `AC-05` (PR #24).

### Pendiente
- **M5 Reportes Gerenciales:** Dashboard de indicadores de ocupación, tiempos de espera e inasistencia.
- **M6 Portal del Paciente / Telemedicina:** Agendamiento en línea y consultas virtuales básicas.
- **Deuda técnica puntual:** Refactorización de funciones con complejidad ciclomática > 10 (`disponibilidad`, `sembrar_catalogos`, `coincidencias_alergia`, `finalizar_atencion`) para el siguiente ciclo.
- **Documentación final y pre-sustentación:** Manual de usuario, arquitectura consolidada y preparación de la sustentación final.

## [0.1.0] - 2026-11-26
Línea base inicial del Sprint 1 con los módulos M1 (Historia Clínica Electrónica y Triaje) y M2 (Agenda y Citas) en monolito modular FastAPI + SQLAlchemy, autenticación JWT con RBAC y bitácora de auditoría inmutable (PR #7).
