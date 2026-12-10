"""HU13 tablero gerencial: ocupación, espera, inasistencia e ingresos por convenio (RF-008)."""

from datetime import date, datetime, timedelta
from time import perf_counter

import pytest
from sqlalchemy import insert, select

URL = "/api/v1/reportes/indicadores"
GERENCIA = "ger.rmedina"
# Semana de lunes a domingo anterior a los datos de demostración: 6 días x 20 bloques.
SEMANA = {"desde": "2025-03-03", "hasta": "2025-03-09"}
BLOQUES = 120


def _hora(texto: str) -> datetime:
    return datetime.fromisoformat(f"2025-03-{texto}")


class _Registro:
    def __init__(self, db):
        from backend.modulos.agenda.models import Consultorio, Medico
        from backend.modulos.convenios.models import Convenio, ServicioMedico
        from backend.modulos.hce.models import Paciente
        from backend.modulos.seguridad.models import Usuario

        self.db = db
        self.medicos = {m.apellidos.split()[0]: m for m in db.scalars(select(Medico))}
        self.consultorios = {c.numero: c.id_consultorio for c in db.scalars(select(Consultorio))}
        self.convenios = {c.codigo_convenio: c.id_convenio for c in db.scalars(select(Convenio))}
        self.pacientes = {p.numero_documento: p for p in db.scalars(select(Paciente))}
        self.usuario = db.scalar(select(Usuario.id_usuario))
        self.servicio = db.scalar(select(ServicioMedico.id_servicio))

    def _guardar(self, objeto):
        self.db.add(objeto)
        self.db.flush()
        return objeto

    def cita(self, medico, consultorio, documento, inicio, estado, llegada=None):
        from backend.modulos.agenda.models import Cita

        return self._guardar(
            Cita(
                id_paciente=self.pacientes[documento].id_paciente,
                id_medico=self.medicos[medico].id_medico,
                id_consultorio=self.consultorios[consultorio],
                fecha_hora_inicio=_hora(inicio),
                fecha_hora_fin=_hora(inicio) + timedelta(minutes=30),
                estado=estado,
                hora_llegada=_hora(llegada) if llegada else None,
                motivo_cancelacion="Solicitud del paciente" if estado == "CANCELADA" else None,
                creado_por=self.usuario,
            )
        )

    def atencion(self, medico, documento, inicio, cita=None, anulada=False):
        from backend.modulos.hce.models import Atencion

        anulacion = {
            "anulado": True,
            "motivo_anulacion": "Registro duplicado por error de digitación",
            "anulado_por": self.usuario,
            "anulado_en": _hora(inicio),
        }
        return self._guardar(
            Atencion(
                id_paciente=self.pacientes[documento].id_paciente,
                id_medico=self.medicos[medico].id_medico,
                id_cita=cita.id_cita if cita else None,
                tipo_atencion="CONSULTA_EXTERNA" if cita else "TOPICO_URGENCIA",
                estado="FINALIZADA",
                motivo_consulta="Control",
                inicio_consulta=_hora(inicio),
                finalizada_en=_hora(inicio) + timedelta(minutes=20),
                creado_en=_hora(inicio),
                **(anulacion if anulada else {}),
            )
        )

    def factura(self, atencion, convenio, *lineas, estado="EMITIDA"):
        from backend.modulos.facturacion.models import Factura, FacturaDetalle

        self._guardar(
            Factura(
                numero_comprobante=f"PRUEBA-{atencion.id_atencion}",
                id_atencion=atencion.id_atencion,
                id_convenio=self.convenios[convenio],
                estado=estado,
                creado_por=self.usuario,
                fecha_emision=atencion.finalizada_en,
                lineas=[
                    FacturaDetalle(
                        id_servicio=self.servicio,
                        precio_unitario=round(cubierto + copago, 2),
                        monto_cubierto=cubierto,
                        copago=copago,
                    )
                    for cubierto, copago in lineas
                ],
            )
        )


PACIFICO, PARTICULAR, RIMAC = "45892014", "71452398", "10254879"


@pytest.fixture
def semana(client):
    from backend.database import SessionLocal

    with SessionLocal() as db:
        r = _Registro(db)
        cita = r.cita("Ramos", "C01", PACIFICO, "03T09:00", "ATENDIDA", "03T08:50")
        atencion = r.atencion("Ramos", PACIFICO, "03T09:10", cita)
        r.factura(atencion, "EPS_PACIFICO", (80.10, 20.20), (50.00, 10.00))
        cita = r.cita("Ramos", "C01", PARTICULAR, "03T09:30", "ATENDIDA", "03T09:20")
        r.factura(r.atencion("Ramos", PARTICULAR, "03T09:30", cita), "PARTICULAR", (0, 90.00))
        r.cita("Ramos", "C01", PACIFICO, "03T10:00", "NO_ASISTIO")
        cita = r.cita("Mendoza", "C05", PACIFICO, "04T09:00", "ATENDIDA", "04T08:30")
        r.factura(r.atencion("Mendoza", PACIFICO, "04T09:15", cita), "EPS_PACIFICO", (97.75, 42.25))
        r.cita("Mendoza", "C05", PARTICULAR, "04T09:30", "CANCELADA")
        cita = r.cita("Mendoza", "C05", PACIFICO, "05T09:00", "ATENDIDA", "05T08:00")
        r.factura(r.atencion("Mendoza", PACIFICO, "05T09:00", cita, anulada=True), "EPS_PACIFICO", (500.00, 0))
        r.cita("Mendoza", "C05", RIMAC, "08T18:30", "CONFIRMADA")
        r.factura(r.atencion("Mendoza", RIMAC, "08T19:00"), "EPS_RIMAC", (700.00, 0), estado="ANULADA")
        cita = r.cita("Ramos", "C01", PACIFICO, "10T08:00", "ATENDIDA", "10T06:00")
        r.factura(r.atencion("Ramos", PACIFICO, "10T08:00", cita), "EPS_PACIFICO", (900.00, 0))
        datos = {
            "especialidades": {m.especialidad.nombre: m.id_especialidad for m in r.medicos.values()},
            "convenios": r.convenios,
        }
        db.commit()
    return datos


def _tablero(client, login, **filtros) -> dict:
    respuesta = client.get(URL, params={**SEMANA, **filtros}, headers=login(GERENCIA))
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


@pytest.mark.integration
def test_resumen_del_periodo(client, login, semana):
    resumen = _tablero(client, login)["resumen"]
    assert resumen == {
        "citas": 7,
        "citas_por_estado": {
            "CONFIRMADA": 1, "EN_ESPERA": 0, "ATENDIDA": 4, "CANCELADA": 1, "REPROGRAMADA": 0, "NO_ASISTIO": 1,
        },
        "ocupacion_porcentaje": 0.4,
        "espera_promedio_minutos": 25.0,
        "inasistencia_porcentaje": 20.0,
        "facturado_total": 390.30,
        "comprobantes": 3,
    }


@pytest.mark.integration
def test_ocupacion_incluye_todos_los_consultorios_y_no_cuenta_las_canceladas(client, login, semana):
    ocupacion = {o["consultorio"]: o for o in _tablero(client, login)["ocupacion"]}
    assert len(ocupacion) == 12
    assert {o["bloques_disponibles"] for o in ocupacion.values()} == {BLOQUES}
    ocupados = {numero: o["bloques_ocupados"] for numero, o in ocupacion.items() if o["bloques_ocupados"]}
    assert ocupados == {"C01": 3, "C05": 3}
    assert ocupacion["C01"]["ocupacion_porcentaje"] == 2.5
    assert ocupacion["C02"]["ocupacion_porcentaje"] == 0


@pytest.mark.integration
def test_espera_e_inasistencia_por_especialidad(client, login, semana):
    filas = {e["especialidad"]: e for e in _tablero(client, login)["especialidades"]}
    assert set(filas) == {"Cardiología", "Medicina General"}
    general, cardiologia = filas["Medicina General"], filas["Cardiología"]
    assert (general["espera_promedio_minutos"], general["atenciones_con_espera"]) == (15.0, 2)
    assert (general["inasistencias"], general["citas_con_asistencia"], general["inasistencia_porcentaje"]) == (1, 3, 33.3)
    # La atención anulada esperó 60 minutos y no entra en el promedio.
    assert (cardiologia["espera_promedio_minutos"], cardiologia["atenciones_con_espera"]) == (45.0, 1)
    assert cardiologia["inasistencia_porcentaje"] == 0


@pytest.mark.integration
def test_ingresos_por_convenio_excluyen_lo_anulado(client, login, semana):
    ingresos = _tablero(client, login)["ingresos"]
    montos = [(i["convenio"], i["comprobantes"], i["monto_cubierto"], i["copago"], i["total"]) for i in ingresos]
    assert montos == [
        ("Pacífico EPS", 2, 227.85, 72.45, 300.30),
        ("Paciente particular", 1, 0, 90.0, 90.0),
    ]


@pytest.mark.integration
def test_filtro_por_especialidad_alcanza_a_todos_los_indicadores(client, login, semana):
    cardiologia = semana["especialidades"]["Cardiología"]
    tablero = _tablero(client, login, especialidades=[cardiologia])
    assert [e["especialidad"] for e in tablero["especialidades"]] == ["Cardiología"]
    assert {o["consultorio"]: o["bloques_ocupados"] for o in tablero["ocupacion"] if o["bloques_ocupados"]} == {"C05": 3}
    assert (tablero["resumen"]["citas"], tablero["resumen"]["facturado_total"]) == (4, 140.0)
    todas = _tablero(client, login, especialidades=[cardiologia, semana["especialidades"]["Medicina General"]])
    assert todas["resumen"] == _tablero(client, login)["resumen"]


@pytest.mark.integration
def test_filtro_por_convenio(client, login, semana):
    tablero = _tablero(client, login, convenios=[semana["convenios"]["PARTICULAR"]])
    assert tablero["resumen"]["citas"] == 2
    assert tablero["resumen"]["espera_promedio_minutos"] == 10.0
    assert [i["convenio"] for i in tablero["ingresos"]] == ["Paciente particular"]


@pytest.mark.integration
def test_periodo_sin_datos_no_divide_entre_cero(client, login):
    tablero = client.get(
        URL, params={"desde": "2025-03-09", "hasta": "2025-03-09"}, headers=login(GERENCIA)
    ).json()
    assert tablero["filtros"]["dias_con_atencion"] == 0
    assert tablero["especialidades"] == tablero["ingresos"] == []
    resumen = tablero["resumen"]
    assert resumen["ocupacion_porcentaje"] is resumen["espera_promedio_minutos"] is None
    assert resumen["inasistencia_porcentaje"] is None and resumen["facturado_total"] == 0


@pytest.mark.integration
def test_sin_fechas_usa_los_ultimos_30_dias(client, login):
    from backend.core import tiempo

    filtros = client.get(URL, headers=login(GERENCIA)).json()["filtros"]
    assert date.fromisoformat(filtros["hasta"]) == tiempo.hoy()
    assert date.fromisoformat(filtros["desde"]) == tiempo.hoy() - timedelta(days=29)


@pytest.mark.integration
@pytest.mark.parametrize(
    ("desde", "hasta"), [("2025-03-09", "2025-03-03"), ("2024-01-01", "2025-01-01"), ("no-es-fecha", "2025-01-01")]
)
def test_rango_no_valido_responde_422(client, login, desde, hasta):
    assert client.get(URL, params={"desde": desde, "hasta": hasta}, headers=login(GERENCIA)).status_code == 422


@pytest.mark.integration
def test_acepta_un_anio_completo(client, login):
    respuesta = client.get(URL, params={"desde": "2024-01-01", "hasta": "2024-12-31"}, headers=login(GERENCIA))
    assert respuesta.status_code == 200


@pytest.mark.integration
@pytest.mark.parametrize("usuario", ["admision.rquispe", "med.aramos", "enf.rpaz", "caja.evargas", "admin.sira"])
def test_solo_gerencia_ve_el_tablero(client, login, usuario):
    assert client.get(URL, headers=login(usuario)).status_code == 403


@pytest.mark.integration
def test_exige_sesion(client):
    assert client.get(URL).status_code == 401


@pytest.mark.integration
def test_no_expone_datos_de_pacientes(client, login, semana):
    texto = client.get(URL, params=SEMANA, headers=login(GERENCIA)).text
    for dato in (PACIFICO, PARTICULAR, "Quispe", "Paredes", '"paciente"'):
        assert dato not in texto


@pytest.mark.aceptacion
def test_hu13_responde_en_menos_de_3_segundos_con_un_anio_de_citas(client, login):
    # Dado: un año con 12 consultorios a media capacidad (más de 36 000 citas atendidas)
    from backend.database import SessionLocal
    from backend.modulos.agenda.models import Cita
    from backend.modulos.agenda.service import turnos_del_dia

    with SessionLocal() as db:
        r = _Registro(db)
        medicos = [m.id_medico for m in r.medicos.values()]
        pacientes = [p.id_paciente for p in r.pacientes.values()]
        citas = [
            {
                "id_paciente": pacientes[(n + i) % len(pacientes)],
                "id_medico": medicos[i % len(medicos)],
                "id_consultorio": consultorio,
                "fecha_hora_inicio": inicio,
                "fecha_hora_fin": fin,
                "estado": "ATENDIDA",
                "hora_llegada": inicio - timedelta(minutes=10),
                "creado_por": r.usuario,
            }
            for n in range(366)
            for _, inicio, fin in turnos_del_dia(date(2024, 1, 1) + timedelta(days=n))[::2]
            for i, consultorio in enumerate(r.consultorios.values())
        ]
        db.execute(insert(Cita), citas)
        db.commit()
    cabeceras = login(GERENCIA)

    # Cuando: gerencia consulta el año completo
    inicio = perf_counter()
    respuesta = client.get(URL, params={"desde": "2024-01-01", "hasta": "2024-12-31"}, headers=cabeceras)
    duracion = perf_counter() - inicio

    # Entonces: el tablero responde con el total correcto en 3 segundos o menos (RF-008)
    assert respuesta.json()["resumen"]["citas"] == len(citas) > 36_000
    assert respuesta.json()["resumen"]["ocupacion_porcentaje"] == 50.0
    assert duracion <= 3
