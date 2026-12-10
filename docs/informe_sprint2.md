# Informe del Sprint 2 — SIRA (Clínica San Rafael S.A.C.)

Periodo: 2026-11-19 al 2026-12-02 · Versión: v0.2.0  
Equipo: Grupo A (`SW705U`) — Albino Soto, Christopher Henrry · Inga Champi, Franz Joe · Rashuaman Sapallanay, Ricco Didier  
Repositorio: https://github.com/francito69/SW705U-grupo-A · Release: https://github.com/francito69/SW705U-grupo-A/releases/tag/v0.2.0

## 1. Objetivo y resultado

El objetivo del Sprint 2 fue integrar los módulos del incremento clínico-administrativo de SIRA (validación de DNI y edad en M1, flujo cita–triaje–atención en M2, recordatorios de citas 24 h antes `HU-07` con canal `SMS`, cobertura ≥ 90 % en CI, y validación integral con pruebas de aceptación, pruebas de sistema y despliegue de demostración en versión `v0.2.0`).

**Resultado:** **Cumplido al 100 %**. Se completaron los 19 puntos comprometidos del Sprint 2 (`HU-03a`, `HU-03b`, `HU-02`, `T-01` y `HU-07`) y adicionalmente se integraron los módulos de Laboratorio e Imágenes (`HU-09`, `HU-10`), Facturación por convenio (`HU-11`) y las pantallas web en React + Vite, quedando todo respaldado por la etiqueta anotada `v0.2.0`, el `CHANGELOG.md` y la prueba de humo aprobada.

## 2. Métricas del sprint

| Métrica | Sprint 1 | Sprint 2 | Lectura |
| :--- | :---: | :---: | :--- |
| Puntos comprometidos | 24 | 19 | Alcance ajustado a la capacidad real de 10 días hábiles sin historias > 5 pts |
| Velocidad (puntos hechos) | 21 | 19 | Se cerró el 100 % del compromiso base (más módulos M3/M4 y frontend) |
| Cumplimiento | 87.5 % | 100.0 % | Mejora de +12.5 puntos porcentuales respecto al Sprint 1 |
| Puntos por día hábil | 1.4 (21 en 15 días) | 1.9 (19 en 10 días) | Incremento de +35.7 % en ritmo diario de entrega |
| Tiempo de ciclo (mediana / máximo) | — | 0.0 días / 4.0 días | Mediana en 0.0 días sobre 13 PRs fusionados; el pico de 4.0 días ocurrió en el lote inicial (#8–#12) antes de aplicar A4 |
| Defectos hallados y corregidos | 2 (D1 y D2) | 4 (D1, D2, D3 y D4) | Todos cerrados con prueba de regresión en verde (0 defectos abiertos al cierre) |

## 3. Calidad del incremento

- **Suite de pruebas automatizadas (`pytest`):** **211 pruebas en verde** (`0 failed`), distribuidas en cuatro niveles con marcadores estrictos registrados en `sira/pytest.ini`:
  - Unitarias (`-m unit`): reglas de dominio (DNI, edad, copagos, horarios, alergias, triaje, recordatorios).
  - Integración (`-m integration`): endpoints FastAPI + SQLAlchemy en memoria (auth, pacientes, citas, reprogramación, triaje, atenciones, anulación, auditoría, laboratorio, facturación).
  - Aceptación (`-m aceptacion`): **5 passed** (`AC-01` a `AC-05`, escenarios Dado/Cuando/Entonces en `sira/tests/test_aceptacion.py`).
  - Sistema (`-m sistema`): **1 passed** (`test_flujo_completo_sira` en `sira/tests/test_sistema.py`, recorriendo salud → paciente → cita → 409 → recordatorio → check-in → triaje → atención → HCE → facturación).
- **Cobertura con ramas:** **95.86 %** (`2696` sentencias, `69` sin cubrir, `446` ramas, `55` parciales), superando el umbral obligatorio de **90 %** en CI. El módulo corregido (`backend/modulos/ddl.py`) alcanza **100 %** de cobertura.
- **Estilo estático (`ruff`):** `All checks passed!` (0 errores en `backend`, `tests` y `scripts`).
- **Defectos gestionados:** Se registró y corrigió el defecto **D4** (severidad Alta, hallado por `AC-05` y revisión de PR #22): las tablas `facturas` y `factura_detalle` carecían de triggers anti-borrado físico (RNF-004) en `sira/backend/modulos/ddl.py`. Se cerró en la rama `fix/d4-facturas-sin-borrado` (PR #24) con historial rojo → verde de la prueba de regresión `AC-05`.

## 4. Despliegue de demostración

- **Entorno:** Servidor local Python 3.12 (`uvicorn backend.main:app --host 127.0.0.1 --port 8000`) y ruta alternativa con contenedor Docker (`sira/Dockerfile` y `render.yaml` para Render).
- **Dirección:** `http://127.0.0.1:8000` (endpoint de salud `GET /salud`).
- **Versión desplegada:** `0.2.0` (inyectada por variable de entorno `APP_VERSION=0.2.0`, sin secretos en el repositorio; plantilla ficticia en `sira/.env.example`).
- **Prueba de humo (`sira/scripts/humo.py`):**
  - Con versión esperada `0.2.0`: **6/6 comprobaciones `[OK]` → `RESULTADO: APROBADA` (exit 0)**.
  - Con versión incorrecta `0.9.9`: **`[FALLA] versión desplegada = 0.9.9` → `RESULTADO: RECHAZADA` (exit 1)**.
  - Arranque con `APP_VERSION=0.3.0-demo`: `/salud` devolvió `{"estado":"ok","version":"0.3.0-demo"}`, confirmando configuración dinámica por variable de entorno.
- **Plan de retorno:** Ante falla en `/salud` o en la prueba de humo, se detiene el proceso/contenedor, se realiza `git checkout v0.1.0` (o imagen `clinica-san-rafael:0.1.0`), se reinicia con `APP_VERSION=0.1.0` y no se entrega la demostración hasta aprobar `humo.py`.

## 5. Retrospectiva

### Estado de las acciones de mejora del Sprint 1

| Acción | Resultado | Evidencia | Decisión |
| :--- | :--- | :--- | :--- |
| **A1:** ninguna historia de más de 5 puntos | Cumplida | Todas las historias en `metricas/sprint2.csv` tienen 3 o 5 pts (`HU-03a`, `HU-03b`, `HU-02`, `T-01`, `HU-07`) | Mantener |
| **A2:** casos de prueba antes de codificar | Cumplida | Historial TDD rojo→verde en `HU-07` (PR #14) y regresión `AC-05` para `D4` (PR #24) | Mantener |
| **A3:** tablero actualizado a diario | Parcial | Se concentró un lote de fusiones el 26/11 (#8–#12), luego se regularizó el flujo del 03/12 (#17–#22) | Ajustar: actualización diaria obligatoria al cierre de la Daily |
| **A4 (nueva):** revisar los PR en 24 horas | Cumplida | Los 8 PRs posteriores al corte (#14–#22) bajaron la mediana de ciclo de 4.0 días a 0.0 días | Mantener |

### Nuevas acciones de mejora para la siguiente etapa (máximo 3)

1. **Verificación de triggers RNF-004 en cada nueva tabla:** Incluir en la lista de revisión de PR que toda tabla transaccional nueva figure en `TABLAS_SIN_BORRADO` de `ddl.py` con su prueba de regresión (meta: 0 defectos de integridad en revisión).
2. **Refactorización progresiva de complejidad:** Reducir `disponibilidad` (`E 31`) y `coincidencias_alergia` (`C 15`) a grado `B` (≤ 10) manteniendo cobertura ≥ 95 %.
3. **Automatizar prueba de humo en CI de despliegue:** Ejecutar `sira/scripts/humo.py` contra el contenedor levantado antes de publicar cualquier tag `v0.x.y` (meta: 100 % de releases validados automáticamente).

## 6. Pendientes y siguiente paso

- **Backlog restante:** Módulo M5 (Reportes gerenciales) y Módulo M6 (Portal del paciente / telemedicina), además de la deuda técnica de complejidad en 6 funciones heredadas.
- **Siguiente paso (Semanas 15–16):** Consolidar la documentación final del proyecto (manual técnico, manual de usuario y arquitectura actualizada), fusionar los PRs de cierre `#23`–`#27` tras revisión cruzada del equipo y preparar el guion y entorno en vivo para la **pre-sustentación** y sustentación final.
