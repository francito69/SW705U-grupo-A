"""HU14 - Portal del paciente: acceso, reserva en línea y datos propios."""

import pytest

from conftest import PASSWORD, bloque, dia_habil, proximo_domingo

PORTAL = "/api/v1/portal"
MARIA = "dni.45892014"
ELENA = "dni.40517823"
DIEGO = "dni.73019458"
# Paciente ficticia registrada en la clínica que aún no tiene acceso al portal.
LUCIA = {
    "tipo_documento": "DNI",
    "numero_documento": "70264519",
    "fecha_nacimiento": "1998-07-02",
    "telefono": "987650017",
    "password": "clave-de-lucia",
}


def especialidad(client, cabeceras, nombre="Dermatología") -> int:
    lista = client.get("/api/v1/especialidades", headers=cabeceras).json()
    return next(e["id_especialidad"] for e in lista if e["nombre"] == nombre)


def medicos_libres(client, cabeceras, fecha, nombre="Dermatología") -> list[dict]:
    parametros = {"fecha": str(fecha), "id_especialidad": especialidad(client, cabeceras, nombre)}
    respuesta = client.get(f"{PORTAL}/disponibilidad", params=parametros, headers=cabeceras)
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()["medicos"]


def reservar(client, cabeceras, inicio=None, nombre="Dermatología"):
    inicio = inicio or bloque(10, "10:00")
    id_medico = medicos_libres(client, cabeceras, inicio[:10], nombre)[0]["id_medico"]
    return client.post(
        f"{PORTAL}/citas", json={"id_medico": id_medico, "fecha_hora_inicio": inicio}, headers=cabeceras
    )


@pytest.mark.aceptacion
def test_la_reserva_del_portal_aparece_en_la_agenda_de_admision(client, login):
    inicio = bloque(10, "10:00")

    respuesta = reservar(client, login(MARIA), inicio)

    assert respuesta.status_code == 201, respuesta.text
    cita = respuesta.json()
    assert (cita["estado"], cita["especialidad"], cita["cancelable"]) == ("CONFIRMADA", "Dermatología", True)
    agenda = client.get("/api/v1/citas", params={"fecha": inicio[:10]}, headers=login("admision.rquispe")).json()
    en_agenda = next(c for c in agenda if c["id_cita"] == cita["id_cita"])
    assert en_agenda["canal_agendamiento"] == "PORTAL_WEB"
    assert en_agenda["paciente"]["nombre_completo"] == "María Elena Quispe Rojas"
    assert en_agenda["fecha_hora_inicio"] == inicio


def test_la_reserva_programa_la_confirmacion_y_el_recordatorio(client, login):
    from sqlalchemy import select

    from backend.database import SessionLocal
    from backend.modulos.notificaciones.models import OutboxNotificacion

    id_cita = reservar(client, login(MARIA)).json()["id_cita"]

    with SessionLocal() as db:
        eventos = set(db.scalars(select(OutboxNotificacion.tipo_evento).where(OutboxNotificacion.id_cita == id_cita)))
    assert eventos == {"CONFIRMACION_CITA", "RECORDATORIO_24H"}


def test_admision_filtra_las_reservas_del_portal(client, login):
    id_cita = reservar(client, login(MARIA)).json()["id_cita"]

    filtro = {"desde": str(dia_habil(0)), "canal": "PORTAL_WEB"}
    citas = client.get("/api/v1/citas", params=filtro, headers=login("admision.rquispe")).json()

    assert [c["id_cita"] for c in citas] == [id_cita]


def test_el_turno_reservado_deja_de_estar_libre(client, login):
    inicio = bloque(10, "10:00")
    reservar(client, login(MARIA), inicio)

    turnos = medicos_libres(client, login(ELENA), inicio[:10])[0]["turnos"]
    repetida = reservar(client, login(ELENA), inicio)

    assert next(t for t in turnos if t["inicio"] == inicio) == {"inicio": inicio, "libre": False}
    assert repetida.status_code == 409
    assert "elija otro" in repetida.json()["detail"]


def test_el_paciente_no_puede_tener_dos_citas_a_la_misma_hora(client, login):
    inicio = bloque(10, "10:00")
    reservar(client, login(MARIA), inicio)

    respuesta = reservar(client, login(MARIA), inicio, "Cardiología")

    assert respuesta.status_code == 409


@pytest.mark.parametrize(
    "inicio",
    [
        "2026-01-05T09:00:00",
        f"{proximo_domingo()}T09:00:00",
        bloque(10, "13:00"),
        bloque(10, "09:10"),
        bloque(120, "09:00"),
    ],
    ids=["pasado", "domingo", "fuera de turno", "fuera de bloque", "más de 90 días"],
)
def test_horarios_no_validos(client, login, inicio):
    id_medico = medicos_libres(client, login(MARIA), dia_habil(10))[0]["id_medico"]

    respuesta = client.post(
        f"{PORTAL}/citas", json={"id_medico": id_medico, "fecha_hora_inicio": inicio}, headers=login(MARIA)
    )

    assert respuesta.status_code == 422


def test_la_disponibilidad_no_ofrece_turnos_pasados(client, login):
    from backend.core import tiempo

    turnos = [t for m in medicos_libres(client, login(MARIA), tiempo.hoy(), "Medicina General") for t in m["turnos"]]

    assert all(t["inicio"] > tiempo.ahora().isoformat() for t in turnos)


def test_mis_citas_muestra_solo_las_propias(client, login):
    ajena = reservar(client, login(ELENA), bloque(10, "11:00")).json()["id_cita"]
    propia = reservar(client, login(MARIA)).json()["id_cita"]

    ids = [c["id_cita"] for c in client.get(f"{PORTAL}/mis-citas", headers=login(MARIA)).json()]

    assert propia in ids and ajena not in ids


def test_cancelar_una_cita_propia_libera_el_turno(client, login):
    inicio = bloque(10, "10:00")
    id_cita = reservar(client, login(MARIA), inicio).json()["id_cita"]

    respuesta = client.post(f"{PORTAL}/citas/{id_cita}/cancelar", headers=login(MARIA))

    assert respuesta.status_code == 200
    assert (respuesta.json()["estado"], respuesta.json()["cancelable"]) == ("CANCELADA", False)
    assert reservar(client, login(ELENA), inicio).status_code == 201
    detalle = client.get(f"/api/v1/citas/{id_cita}", headers=login("admision.rquispe")).json()
    assert detalle["motivo_cancelacion"] == "Cancelada por el paciente desde el portal"


def test_no_se_cancela_una_cita_ajena(client, login):
    id_cita = reservar(client, login(ELENA)).json()["id_cita"]

    respuesta = client.post(f"{PORTAL}/citas/{id_cita}/cancelar", headers=login(MARIA))

    assert respuesta.status_code == 404
    assert client.get(f"{PORTAL}/mis-citas", headers=login(ELENA)).json()[0]["estado"] == "CONFIRMADA"


def test_no_se_cancela_una_cita_ya_atendida(client, login):
    citas = client.get(f"{PORTAL}/mis-citas", headers=login(MARIA)).json()
    atendida = next(c for c in citas if c["estado"] == "ATENDIDA")

    respuesta = client.post(f"{PORTAL}/citas/{atendida['id_cita']}/cancelar", headers=login(MARIA))

    assert atendida["cancelable"] is False
    assert respuesta.status_code == 409


def test_un_paciente_registrado_crea_su_acceso_y_reserva(client):
    acceso = client.post(f"{PORTAL}/acceso", json=LUCIA)

    assert acceso.status_code == 201, acceso.text
    assert acceso.json()["usuario"]["rol"] == "PACIENTE"
    ingreso = client.post("/api/v1/auth/login", json={"username": "dni.70264519", "password": LUCIA["password"]})
    cabeceras = {"Authorization": f"Bearer {ingreso.json()['access_token']}"}
    assert client.get(f"{PORTAL}/perfil", headers=cabeceras).json()["nombre_completo"] == "Lucía Fernanda Salazar Núñez"
    assert reservar(client, cabeceras).status_code == 201


@pytest.mark.parametrize(
    "cambio", [{"numero_documento": "11112222"}, {"fecha_nacimiento": "1998-07-03"}, {"telefono": "987650018"}]
)
def test_el_acceso_exige_datos_que_coincidan_sin_decir_cual_falla(client, cambio):
    respuesta = client.post(f"{PORTAL}/acceso", json={**LUCIA, **cambio})

    assert respuesta.status_code == 422
    assert respuesta.json()["detail"].startswith("Los datos no coinciden")


def test_no_se_reemplaza_un_acceso_existente(client):
    client.post(f"{PORTAL}/acceso", json=LUCIA)

    respuesta = client.post(f"{PORTAL}/acceso", json={**LUCIA, "password": "otra-clave-distinta"})

    assert respuesta.status_code == 409
    nuevo = client.post("/api/v1/auth/login", json={"username": "dni.70264519", "password": "otra-clave-distinta"})
    assert nuevo.status_code == 401


def test_la_contrasena_necesita_ocho_caracteres(client):
    assert client.post(f"{PORTAL}/acceso", json={**LUCIA, "password": "corta"}).status_code == 422


def test_el_login_no_revela_si_el_documento_existe(client):
    respuestas = [
        client.post("/api/v1/auth/login", json={"username": usuario, "password": "incorrecta"})
        for usuario in (MARIA, "dni.11112222")
    ]

    assert [r.status_code for r in respuestas] == [401, 401]
    assert respuestas[0].json() == respuestas[1].json()


def test_el_historial_incluye_recetas_y_resultados_propios(client, login):
    atenciones = client.get(f"{PORTAL}/atenciones", headers=login(MARIA)).json()

    resfrio = next(a for a in atenciones if a["motivo"].startswith("Dolor de garganta"))
    assert resfrio["medico"] == "Alberto Ramos Peña"
    assert [r["medicamento"] for r in resfrio["recetas"]] == ["Paracetamol", "Clorfenamina"]
    assert [r["examen"] for r in resfrio["resultados"]] == ["Hemograma completo"]


def test_el_historial_no_muestra_notas_internas_ni_atenciones_anuladas(client, login):
    from backend.database import SessionLocal
    from backend.modulos.hce.models import Atencion

    atenciones = client.get(f"{PORTAL}/atenciones", headers=login(MARIA)).json()

    assert all("anamnesis" not in a for a in atenciones)
    with SessionLocal() as db:
        registros = [db.get(Atencion, a["id_atencion"]) for a in atenciones]
        assert registros and all(r.estado == "FINALIZADA" and not r.anulado for r in registros)


def test_descargar_solo_los_resultados_propios(client, login):
    atenciones = client.get(f"{PORTAL}/atenciones", headers=login(MARIA)).json()
    id_orden = next(r["id_orden"] for a in atenciones for r in a["resultados"])

    propio = client.get(f"{PORTAL}/resultados/{id_orden}/archivo", headers=login(MARIA))
    ajeno = client.get(f"{PORTAL}/resultados/{id_orden}/archivo", headers=login(DIEGO))

    assert propio.status_code == 200 and propio.content.startswith(b"%PDF")
    assert ajeno.status_code == 404


def test_el_paciente_actualiza_solo_sus_datos_de_contacto(client, login):
    datos = {"telefono": "+51 912 345 678", "email": "", "direccion": "Av. Nueva 100", "nombres": "Otro"}

    respuesta = client.put(f"{PORTAL}/perfil", json=datos, headers=login(MARIA))

    assert respuesta.status_code == 200, respuesta.text
    perfil = client.get(f"{PORTAL}/perfil", headers=login(MARIA)).json()
    assert (perfil["telefono"], perfil["email"], perfil["direccion"]) == ("912345678", None, "Av. Nueva 100")
    assert perfil["nombre_completo"] == "María Elena Quispe Rojas"


@pytest.mark.parametrize("ruta", ["perfil", "mis-citas", "atenciones"])
def test_el_portal_es_solo_para_pacientes(client, login, ruta):
    assert client.get(f"{PORTAL}/{ruta}").status_code == 401
    assert client.get(f"{PORTAL}/{ruta}", headers=login("admision.rquispe")).status_code == 403


@pytest.mark.parametrize(
    "ruta",
    ["pacientes", "pacientes/1", "pacientes/1/hce", "citas", "citas/1", "laboratorio/ordenes",
     "facturacion/pendientes", "reportes/indicadores", "auditoria", "notificaciones"],
)
def test_el_paciente_no_entra_a_las_rutas_del_personal(client, login, ruta):
    assert client.get(f"/api/v1/{ruta}", headers=login(MARIA)).status_code == 403


def test_una_cuenta_sin_paciente_activo_no_usa_el_portal(client, login):
    from sqlalchemy import select

    from backend.database import SessionLocal
    from backend.modulos.hce.models import Paciente

    cabeceras = login(MARIA)
    with SessionLocal() as db:
        db.scalars(select(Paciente).where(Paciente.numero_documento == "45892014")).one().activo = False
        db.commit()

    assert client.get(f"{PORTAL}/perfil", headers=cabeceras).status_code == 403


def test_las_cuentas_de_demostracion_del_portal_funcionan(client):
    demo = client.get("/api/v1/auth/demo").json()

    assert {p["numero_documento"] for p in demo["pacientes"]} == {"45892014", "40517823", "73019458"}
    for paciente in demo["pacientes"]:
        usuario = f"dni.{paciente['numero_documento']}"
        assert client.post("/api/v1/auth/login", json={"username": usuario, "password": PASSWORD}).status_code == 200
