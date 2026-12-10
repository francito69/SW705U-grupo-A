"""Pruebas de aceptación del Sprint 2 — SIRA (Clínica San Rafael S.A.C.).

Cada prueba corresponde a un escenario Dado / Cuando / Entonces de la matriz de trazabilidad.
"""

from datetime import datetime, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from backend.citas import CitaRecordatorio
from backend.notificaciones import NotificadorSimulado
from backend.recordatorios import enviar_recordatorios
from conftest import PASSWORD, bloque
from test_citas import _cita

pytestmark = pytest.mark.aceptacion

API = "/api/v1"


def test_ac01_registrar_y_buscar_paciente_por_dni(client, login):
    # Dado: un usuario de admisión autenticado y un paciente ficticio nuevo con DNI válido
    admision = login("admision.rquispe")
    paciente = {
        "tipo_documento": "DNI",
        "numero_documento": "87654321",
        "nombres": "Valeria",
        "apellido_paterno": "Salazar",
        "apellido_materno": "Paredes",
        "fecha_nacimiento": "1994-06-15",
        "sexo": "F",
        "telefono": "987654321",
        "email": "valeria.salazar@ejemplo.pe",
        "id_convenio": 1,
    }

    # Cuando: registra al paciente, lo busca por DNI, consulta un DNI inexistente e intenta un DNI inválido
    creado = client.post(f"{API}/pacientes", json=paciente, headers=admision)
    encontrado = client.get(f"{API}/pacientes", params={"q": "87654321"}, headers=admision)
    inexistente = client.get(f"{API}/pacientes", params={"q": "00000000"}, headers=admision)
    invalido = client.post(f"{API}/pacientes", json={**paciente, "numero_documento": "1234567"}, headers=admision)

    # Entonces: el registro es 201, la búsqueda devuelve al paciente, el inexistente devuelve [] y el inválido 422
    assert creado.status_code == 201, creado.text
    assert encontrado.status_code == 200
    assert len(encontrado.json()) == 1
    assert encontrado.json()[0]["numero_documento"] == "87654321"
    assert inexistente.status_code == 200 and inexistente.json() == []
    assert invalido.status_code == 422


def test_ac02_agendar_cita_30_min_y_bloquear_solapamiento(client, login):
    # Dado: un paciente registrado y un bloque horario libre de 30 minutos
    admision = login("admision.rquispe")
    inicio = bloque(dias=15, hora="09:30")

    # Cuando: admisión reserva la cita e intenta agendar otra en el mismo horario con el mismo médico
    primera = client.post(f"{API}/citas", json=_cita(paciente=1, inicio=inicio), headers=admision)
    solapada = client.post(f"{API}/citas", json=_cita(paciente=2, inicio=inicio), headers=admision)

    # Entonces: la primera se confirma con duración exacta de 30 min y la segunda responde 409 (Conflicto)
    assert primera.status_code == 201, primera.text
    datos = primera.json()
    assert datos["estado"] == "CONFIRMADA"
    dt_inicio = datetime.fromisoformat(datos["fecha_hora_inicio"])
    dt_fin = datetime.fromisoformat(datos["fecha_hora_fin"])
    assert (dt_fin - dt_inicio) == timedelta(minutes=30)
    assert solapada.status_code == 409


def test_ac03_recordatorio_24h_sin_duplicacion():
    # Dado: una cita reservada dentro de la ventana de 24 horas y un notificador simulado
    ahora = datetime(2026, 11, 26, 9, 0)
    cita = CitaRecordatorio(id_cita=1, dni_paciente="87654321", minutos_restantes=720)
    notificador = NotificadorSimulado()

    # Cuando: se ejecuta el envío de recordatorios en dos ciclos consecutivos
    primer_ciclo = enviar_recordatorios([cita], ahora, notificador)
    segundo_ciclo = enviar_recordatorios([cita], ahora + timedelta(minutes=30), notificador)

    # Entonces: solo se envía una vez por el canal SMS y la cita queda marcada como recordada
    assert primer_ciclo == 1
    assert segundo_ciclo == 0
    assert cita.recordada is True
    assert cita.canal == "SMS"
    assert len(notificador.enviados) == 1


def test_ac04_anulacion_logica_con_justificacion_y_clave(client, login):
    # Dado: una atención existente y un usuario con rol GERENCIA autenticado
    gerencia = login("ger.rmedina")
    payload = {
        "motivo": "Registro de atención duplicado por error de digitación en recepción",
        "password": PASSWORD,
    }

    # Cuando: gerencia anula la atención y luego intenta anularla por segunda vez
    primera = client.post(f"{API}/atenciones/1/anular", json=payload, headers=gerencia)
    segunda = client.post(f"{API}/atenciones/1/anular", json=payload, headers=gerencia)

    # Entonces: la primera responde 200 con anulado=True y la segunda responde 409 (ya anulada)
    assert primera.status_code == 200, primera.text
    assert primera.json()["anulado"] is True
    assert segunda.status_code == 409


@pytest.mark.xfail(
    strict=True,
    reason="Defecto D4: facturas y factura_detalle no figuran en TABLAS_SIN_BORRADO de ddl.py (RNF-004)",
)
def test_ac05_facturacion_emitida_protegida_contra_borrado_fisico(client, login):
    # Dado: una atención finalizada pendiente de facturar con convenio EPS y usuario de caja autenticado
    from backend.database import engine

    caja = login("caja.evargas")
    pendientes = client.get(f"{API}/facturacion/pendientes", headers=caja).json()
    id_atencion = next(p["id_atencion"] for p in pendientes if p["documento"] == "41258963")

    # Cuando: caja emite el comprobante y se intenta borrar físicamente la factura o su detalle en BD
    emitida = client.post(f"{API}/facturacion/atenciones/{id_atencion}/comprobante", headers=caja)
    assert emitida.status_code == 201, emitida.text
    id_factura = emitida.json()["id_factura"]

    # Entonces: la base de datos bloquea el DELETE físico en facturas y factura_detalle (RNF-004)
    with engine.connect() as conexion:
        with pytest.raises(DBAPIError, match="anulación lógica"):
            conexion.execute(text("DELETE FROM factura_detalle WHERE id_factura = :id"), {"id": id_factura})
        conexion.rollback()
        with pytest.raises(DBAPIError, match="anulación lógica"):
            conexion.execute(text("DELETE FROM facturas WHERE id_factura = :id"), {"id": id_factura})
        conexion.rollback()
