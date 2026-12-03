"""HU09 órdenes de examen y HU10 carga de resultados."""

from datetime import timedelta, timezone

import pytest

from backend.core import tiempo

pytestmark = pytest.mark.integration

PDF = b"%PDF-1.4\nresultado ficticio\n%%EOF\n"
MEDICO, LAB = "med.cmendoza", "lab.jhuaman"


def _urgencia(client, login, usuario=MEDICO) -> int:
    medico = client.get("/api/v1/auth/me", headers=login(usuario)).json()["medico"]["id_medico"]
    paciente = client.get("/api/v1/pacientes", params={"q": "45892014"}, headers=login("enf.rpaz")).json()[0]
    signos = {"presion_sistolica": 120, "presion_diastolica": 80, "temperatura": 36.8,
              "frecuencia_cardiaca": 75, "peso": 60, "talla": 1.6}
    respuesta = client.post("/api/v1/urgencias", headers=login("enf.rpaz"),
                            json={"id_paciente": paciente["id_paciente"], "id_medico": medico, **signos})
    assert respuesta.status_code == 201, respuesta.text
    return respuesta.json()["id_atencion"]


def _finalizar(client, login, id_atencion, ordenes, usuario=MEDICO):
    return client.post(f"/api/v1/atenciones/{id_atencion}/finalizar", headers=login(usuario), json={
        "motivo_consulta": "Control general", "diagnosticos": [{"codigo_cie10": "I10"}], "ordenes": ordenes})


def _orden(client, login, usuario=MEDICO) -> dict:
    atencion = _finalizar(client, login, _urgencia(client, login, usuario),
                          [{"codigo_servicio": "LAB-HEM-01", "indicaciones_clinicas": "Ayuno de 8 horas"}], usuario)
    assert atencion.status_code == 200, atencion.text
    return atencion.json()["ordenes"][0]


def _tomar(client, login, id_orden):
    return client.post(f"/api/v1/laboratorio/ordenes/{id_orden}/tomar-muestra", headers=login(LAB))


def _subir(client, login, id_orden, contenido=PDF, toma=None, informe="Valores dentro del rango normal", usuario=LAB):
    return client.post(
        f"/api/v1/laboratorio/ordenes/{id_orden}/resultado",
        headers=login(usuario),
        data={"informe_diagnostico": informe, "fecha_toma_muestra": (toma or tiempo.ahora()).isoformat()},
        files={"archivo": ("resultado.pdf", contenido, "application/pdf")},
    )


def test_hu09_la_orden_queda_solicitada_y_visible_para_laboratorio(client, login):
    orden = _orden(client, login)
    assert orden["estado"] == "SOLICITADO"
    assert orden["codigo_orden"].startswith("ORD-")
    bandeja = client.get("/api/v1/laboratorio/ordenes", params={"estado": "SOLICITADO"}, headers=login(LAB)).json()
    assert orden["id_orden"] in [o["id_orden"] for o in bandeja]


def test_hu09_examen_fuera_del_catalogo_no_cierra_la_atencion(client, login):
    id_atencion = _urgencia(client, login)
    respuesta = _finalizar(client, login, id_atencion, [{"codigo_servicio": "NO-EXISTE"}])
    assert respuesta.status_code == 422
    detalle = client.get(f"/api/v1/atenciones/{id_atencion}", headers=login(MEDICO)).json()
    assert detalle["estado"] == "EN_CURSO" and detalle["ordenes"] == []


def test_catalogo_solo_incluye_laboratorio_e_imagenes(client, login):
    examenes = client.get("/api/v1/laboratorio/examenes", headers=login(MEDICO)).json()
    assert examenes and {e["tipo_servicio"] for e in examenes} <= {"LABORATORIO", "IMAGENES"}


def test_el_medico_solo_ve_sus_ordenes(client, login):
    orden = _orden(client, login)
    propias = client.get("/api/v1/laboratorio/ordenes", headers=login(MEDICO)).json()
    ajenas = client.get("/api/v1/laboratorio/ordenes", headers=login("med.psoto")).json()
    assert orden["id_orden"] in [o["id_orden"] for o in propias]
    assert orden["id_orden"] not in [o["id_orden"] for o in ajenas]


@pytest.mark.parametrize("usuario", ["admision.lflores", "caja.evargas"])
def test_roles_sin_permiso_no_ven_la_bandeja(client, login, usuario):
    assert client.get("/api/v1/laboratorio/ordenes", headers=login(usuario)).status_code == 403


def test_hu10_resultado_completa_la_orden_llega_a_la_hce_y_avisa(client, login):
    orden = _orden(client, login)
    assert _tomar(client, login, orden["id_orden"]).json()["estado"] == "EN_PROCESO"
    respuesta = _subir(client, login, orden["id_orden"])
    assert respuesta.status_code == 201, respuesta.text
    cuerpo = respuesta.json()
    assert cuerpo["estado"] == "COMPLETADO" and cuerpo["resultado"]["dentro_de_plazo"] is True
    hce = client.get(f"/api/v1/pacientes/{cuerpo['id_paciente']}/hce", headers=login(MEDICO)).json()
    en_hce = [o for a in hce["atenciones"] for o in a["ordenes"] if o["id_orden"] == orden["id_orden"]]
    assert en_hce[0]["informe_diagnostico"] == "Valores dentro del rango normal"
    bandeja = client.get("/api/v1/notificaciones", headers=login("admin.sira")).json()
    assert any(n["tipo_evento"] == "AVISO_RESULTADO" and orden["codigo_orden"] in n["mensaje"]
               for n in bandeja["notificaciones"])
    archivo = client.get(f"/api/v1/laboratorio/ordenes/{orden['id_orden']}/resultado/archivo", headers=login(MEDICO))
    assert archivo.status_code == 200 and archivo.content == PDF


def test_resultado_fuera_de_las_4_horas_se_marca(client, login):
    from backend.modulos.laboratorio import service

    class _Resultado:
        fecha_toma_muestra = tiempo.ahora() - timedelta(hours=5)
        fecha_resultado = tiempo.ahora()

    assert service.horas_respuesta(_Resultado()) > service.HORAS_OBJETIVO


def test_no_se_sube_resultado_sin_tomar_la_muestra(client, login):
    assert _subir(client, login, _orden(client, login)["id_orden"]).status_code == 409


def test_no_se_toma_dos_veces_la_muestra(client, login):
    orden = _orden(client, login)
    _tomar(client, login, orden["id_orden"])
    assert _tomar(client, login, orden["id_orden"]).status_code == 409


@pytest.mark.parametrize("cambios", [
    {"contenido": b"texto plano"},
    {"contenido": b""},
    {"contenido": b"%PDF-" + b"0" * (5 * 1024 * 1024)},
    {"informe": "corto"},
    {"toma": "futura"},
    {"toma": "antigua"},
])
def test_resultado_con_datos_no_validos(client, login, cambios):
    orden = _orden(client, login)
    _tomar(client, login, orden["id_orden"])
    if cambios.get("toma") == "futura":
        cambios = {"toma": tiempo.ahora() + timedelta(hours=1)}
    elif cambios.get("toma") == "antigua":
        cambios = {"toma": tiempo.ahora() - timedelta(days=2)}
    assert _subir(client, login, orden["id_orden"], **cambios).status_code == 422


def test_el_medico_no_puede_cargar_resultados(client, login):
    orden = _orden(client, login)
    assert _subir(client, login, orden["id_orden"], usuario=MEDICO).status_code == 403


def test_archivo_inexistente_u_orden_sin_resultado(client, login):
    orden = _orden(client, login)
    base = "/api/v1/laboratorio/ordenes"
    assert client.get(f"{base}/{orden['id_orden']}/resultado/archivo", headers=login(LAB)).status_code == 404
    assert client.get(f"{base}/99999/resultado/archivo", headers=login(LAB)).status_code == 404


def test_archivo_alterado_no_se_entrega(client, login):
    from pathlib import Path

    from backend.core.config import config

    orden = _orden(client, login)
    _tomar(client, login, orden["id_orden"])
    _subir(client, login, orden["id_orden"])
    ruta = next(Path(config.archivos_dir, "resultados").glob(f"{orden['codigo_orden']}-*"))
    ruta.write_bytes(b"%PDF-alterado")
    url = f"/api/v1/laboratorio/ordenes/{orden['id_orden']}/resultado/archivo"
    assert client.get(url, headers=login(LAB)).status_code == 422
    ruta.unlink()
    assert client.get(url, headers=login(LAB)).status_code == 404


def test_el_limite_de_la_bandeja_se_aplica_a_las_ordenes_del_medico(client, login):
    propia = _orden(client, login)
    _orden(client, login, "med.psoto")
    bandeja = client.get("/api/v1/laboratorio/ordenes", params={"limite": 1}, headers=login(MEDICO)).json()
    assert [o["id_orden"] for o in bandeja] == [propia["id_orden"]]


def test_la_toma_de_muestra_con_zona_horaria_se_convierte_a_hora_de_lima(client, login):
    orden = _orden(client, login)
    _tomar(client, login, orden["id_orden"])
    ahora = tiempo.ahora()
    en_utc = ahora.replace(tzinfo=tiempo.ZONA_LIMA).astimezone(timezone.utc)
    respuesta = _subir(client, login, orden["id_orden"], toma=en_utc)
    assert respuesta.status_code == 201, respuesta.text
    assert respuesta.json()["resultado"]["fecha_toma_muestra"] == ahora.isoformat()


def test_otro_medico_descarga_el_resultado_desde_la_historia_unificada(client, login):
    orden = _orden(client, login)
    _tomar(client, login, orden["id_orden"])
    _subir(client, login, orden["id_orden"])
    url = f"/api/v1/laboratorio/ordenes/{orden['id_orden']}/resultado/archivo"
    assert client.get(url, headers=login("med.psoto")).status_code == 200
