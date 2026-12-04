"""HU11 facturación por convenio y cálculo de copagos."""

import pytest

pytestmark = pytest.mark.integration

CAJA, MEDICO = "caja.evargas", "med.cmendoza"
BASE = "/api/v1/facturacion"


def _pendiente(client, login, documento) -> int:
    pendientes = client.get(f"{BASE}/pendientes", headers=login(CAJA)).json()
    return next(p["id_atencion"] for p in pendientes if p["documento"] == documento)


def _urgencia_finalizada(client, login, documento) -> int:
    medico = client.get("/api/v1/auth/me", headers=login(MEDICO)).json()["medico"]["id_medico"]
    paciente = client.get("/api/v1/pacientes", params={"q": documento}, headers=login("enf.rpaz")).json()[0]
    signos = {"presion_sistolica": 120, "presion_diastolica": 80, "temperatura": 36.8,
              "frecuencia_cardiaca": 75, "peso": 70, "talla": 1.7}
    atencion = client.post("/api/v1/urgencias", headers=login("enf.rpaz"),
                           json={"id_paciente": paciente["id_paciente"], "id_medico": medico, **signos}).json()
    respuesta = client.post(f"/api/v1/atenciones/{atencion['id_atencion']}/finalizar", headers=login(MEDICO),
                            json={"motivo_consulta": "Control", "diagnosticos": [{"codigo_cie10": "I10"}]})
    assert respuesta.status_code == 200, respuesta.text
    return atencion["id_atencion"]


def _liquidacion(client, login, id_atencion):
    return client.get(f"{BASE}/atenciones/{id_atencion}/liquidacion", headers=login(CAJA))


def _emitir(client, login, id_atencion, usuario=CAJA):
    return client.post(f"{BASE}/atenciones/{id_atencion}/comprobante", headers=login(usuario))


def test_liquidacion_aplica_el_tarifario_del_convenio_a_consulta_y_examenes(client, login):
    cuerpo = _liquidacion(client, login, _pendiente(client, login, "41258963")).json()
    assert cuerpo["tipo_convenio"] == "EPS"
    lineas = {linea["codigo_servicio"]: (linea["precio_unitario"], linea["monto_cubierto"], linea["copago"]) for linea in cuerpo["lineas"]}
    assert lineas == {"CON-ESP-01": (140.0, 97.75, 42.25), "LAB-LIP-01": (60.0, 51.0, 9.0)}
    assert (cuerpo["monto_total"], cuerpo["monto_cubierto"], cuerpo["copago"]) == (200.0, 148.75, 51.25)


def test_particular_paga_todo_y_no_genera_cuenta_por_cobrar(client, login):
    cuerpo = _emitir(client, login, _urgencia_finalizada(client, login, "71452398")).json()
    assert cuerpo["monto_cubierto"] == 0 and cuerpo["copago"] == cuerpo["monto_total"] == 100.0
    cuentas = client.get(f"{BASE}/cuentas-por-cobrar", headers=login(CAJA)).json()
    assert cuentas == []


def test_soat_cubre_el_total_de_la_urgencia(client, login):
    cuerpo = _liquidacion(client, login, _urgencia_finalizada(client, login, "70819324")).json()
    assert [linea["codigo_servicio"] for linea in cuerpo["lineas"]] == ["PRO-TOP-01"]
    assert cuerpo["copago"] == 0 and cuerpo["monto_cubierto"] == 100.0


def test_servicio_sin_tarifario_se_cobra_completo_y_se_advierte(client, login):
    linea = _liquidacion(client, login, _urgencia_finalizada(client, login, "45892014")).json()["lineas"][0]
    assert linea["tarifario_vigente"] is False and linea["copago"] == linea["precio_unitario"]


def test_el_comprobante_registra_la_cuenta_por_cobrar_a_la_aseguradora(client, login):
    id_atencion = _pendiente(client, login, "41258963")
    respuesta = _emitir(client, login, id_atencion)
    assert respuesta.status_code == 201, respuesta.text
    comprobante = respuesta.json()
    assert comprobante["numero_comprobante"].startswith("LIQ-") and comprobante["estado"] == "EMITIDA"
    cuentas = client.get(f"{BASE}/cuentas-por-cobrar", headers=login(CAJA)).json()
    assert [(c["comprobantes"], c["monto_por_cobrar"]) for c in cuentas] == [(1, 148.75)]
    emitidos = client.get(f"{BASE}/comprobantes", headers=login("ger.rmedina")).json()
    assert [c["id_atencion"] for c in emitidos] == [id_atencion]
    pendientes = client.get(f"{BASE}/pendientes", headers=login(CAJA)).json()
    assert id_atencion not in [p["id_atencion"] for p in pendientes]


def test_una_atencion_no_se_factura_dos_veces(client, login):
    id_atencion = _pendiente(client, login, "41258963")
    _emitir(client, login, id_atencion)
    assert _emitir(client, login, id_atencion).status_code == 409
    assert _liquidacion(client, login, id_atencion).status_code == 409


def test_no_se_liquida_una_atencion_en_curso_ni_inexistente(client, login):
    urgencias = client.get("/api/v1/atenciones/en-curso", headers=login("med.aramos")).json()
    assert _liquidacion(client, login, urgencias[0]["id_atencion"]).status_code == 409
    assert _liquidacion(client, login, 99999).status_code == 404


def test_atencion_anulada_no_se_liquida_ni_se_cobra(client, login):
    id_atencion = _pendiente(client, login, "41258963")
    _emitir(client, login, id_atencion)
    anulacion = client.post(f"/api/v1/atenciones/{id_atencion}/anular", headers=login("ger.rmedina"),
                            json={"motivo": "Registro duplicado por error de digitación", "password": "Sira2026"})
    assert anulacion.status_code == 200, anulacion.text
    assert client.get(f"{BASE}/cuentas-por-cobrar", headers=login(CAJA)).json() == []
    otra = _urgencia_finalizada(client, login, "70819324")
    client.post(f"/api/v1/atenciones/{otra}/anular", headers=login("ger.rmedina"),
                json={"motivo": "Registro duplicado por error de digitación", "password": "Sira2026"})
    assert _liquidacion(client, login, otra).status_code == 409


@pytest.mark.parametrize("usuario", [MEDICO, "admision.lflores", "enf.rpaz", "lab.jhuaman"])
def test_roles_sin_permiso_no_acceden_a_facturacion(client, login, usuario):
    assert client.get(f"{BASE}/pendientes", headers=login(usuario)).status_code == 403


def test_gerencia_consulta_pero_no_emite(client, login):
    assert _emitir(client, login, _pendiente(client, login, "41258963"), "ger.rmedina").status_code == 403


def test_caja_no_recibe_datos_clinicos(client, login):
    texto = _liquidacion(client, login, _pendiente(client, login, "41258963")).text.lower()
    assert not any(palabra in texto for palabra in ("diagnostico", "alergia", "anamnesis", "receta"))
