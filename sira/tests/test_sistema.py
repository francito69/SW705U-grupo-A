"""Prueba de sistema de punta a punta — SIRA (Clínica San Rafael S.A.C.).

Recorre el flujo completo: salud, paciente, cita, cita duplicada (409), recordatorio,
check-in, triaje, atención clínica, historia clínica y facturación.
"""

from datetime import datetime, timedelta

import pytest

from backend.citas import CitaRecordatorio
from backend.core import tiempo
from backend.notificaciones import NotificadorSimulado
from backend.recordatorios import enviar_recordatorios
from conftest import bloque
from test_atenciones import CONSULTA
from test_citas import _cita
from test_pacientes import NUEVO
from test_triaje import SIGNOS

pytestmark = pytest.mark.sistema

API = "/api/v1"


def test_flujo_completo_sira(client, login, monkeypatch):
    # 1. Verificación de salud del servicio
    salud = client.get("/salud")
    assert salud.status_code == 200
    assert salud.json()["estado"] == "ok"

    admision = login("admision.rquispe")
    enfermera = login("enf.rpaz")
    medico = login("med.aramos")
    caja = login("caja.evargas")

    # 2. Registro de paciente nuevo y búsqueda por DNI
    paciente_resp = client.post(f"{API}/pacientes", json=NUEVO, headers=admision)
    assert paciente_resp.status_code == 201, paciente_resp.text
    paciente = paciente_resp.json()
    busqueda = client.get(f"{API}/pacientes", params={"q": NUEVO["numero_documento"]}, headers=admision)
    assert busqueda.status_code == 200 and len(busqueda.json()) == 1

    # 3. Reserva de cita y bloqueo de cita solapada (409)
    inicio = bloque(dias=16, hora="10:00")
    cita_resp = client.post(f"{API}/citas", json=_cita(paciente=paciente["id_paciente"], inicio=inicio), headers=admision)
    assert cita_resp.status_code == 201, cita_resp.text
    cita = cita_resp.json()
    duplicada = client.post(f"{API}/citas", json=_cita(paciente=1, inicio=inicio), headers=admision)
    assert duplicada.status_code == 409

    # 4. Recordatorio 24 horas antes (sin duplicación)
    dt_inicio = datetime.fromisoformat(inicio)
    cita_dom = CitaRecordatorio(id_cita=cita["id_cita"], dni_paciente=NUEVO["numero_documento"], minutos_restantes=720)
    notificador = NotificadorSimulado()
    assert enviar_recordatorios([cita_dom], dt_inicio - timedelta(hours=12), notificador) == 1
    assert enviar_recordatorios([cita_dom], dt_inicio - timedelta(hours=11), notificador) == 0

    # 5. Check-in, triaje y atención clínica
    monkeypatch.setattr(tiempo, "ahora", lambda: dt_inicio - timedelta(minutes=15))
    checkin = client.post(f"{API}/citas/{cita['id_cita']}/check-in", headers=admision)
    assert checkin.status_code == 200 and checkin.json()["estado"] == "EN_ESPERA"

    triaje = client.post(f"{API}/triajes", json={"id_cita": cita["id_cita"], **SIGNOS}, headers=enfermera)
    assert triaje.status_code == 201, triaje.text
    id_atencion = triaje.json()["id_atencion"]

    iniciar = client.post(f"{API}/atenciones/{id_atencion}/iniciar", headers=medico)
    assert iniciar.status_code == 200
    finalizar = client.post(f"{API}/atenciones/{id_atencion}/finalizar", json=CONSULTA, headers=medico)
    assert finalizar.status_code == 200 and finalizar.json()["estado"] == "FINALIZADA"

    # 6. Consulta de HCE unificada
    hce = client.get(f"{API}/pacientes/{paciente['id_paciente']}/hce", headers=medico)
    assert hce.status_code == 200 and hce.json()["total_atenciones"] == 1

    # 7. Facturación de la atención finalizada
    comprobante = client.post(f"{API}/facturacion/atenciones/{id_atencion}/comprobante", headers=caja)
    assert comprobante.status_code == 201, comprobante.text
    assert comprobante.json()["estado"] == "EMITIDA"
