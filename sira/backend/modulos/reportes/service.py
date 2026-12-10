"""M5 - Tablero de control gerencial (HU13, RF-008).

Cada indicador se agrega en la base de datos con GROUP BY: la respuesta solo trae
cifras por consultorio, especialidad y convenio, nunca filas de pacientes.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import Float, Select, func, or_, select
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session
from sqlalchemy.sql.functions import FunctionElement

from backend.core import tiempo
from backend.core.errores import ReglaNegocio
from backend.modulos.agenda.models import Cita, Consultorio, Especialidad, Medico
from backend.modulos.agenda.service import turnos_del_dia
from backend.modulos.convenios.models import Convenio
from backend.modulos.facturacion.models import Factura, FacturaDetalle
from backend.modulos.hce.models import Atencion, Paciente

from .schemas import (
    FiltrosAplicados,
    IndicadorEspecialidad,
    IngresoConvenio,
    OcupacionConsultorio,
    ResumenIndicadores,
    TableroGerencial,
)

RANGO_POR_DEFECTO_DIAS = 30
RANGO_MAXIMO_DIAS = 366
ESTADOS_CITA = ("CONFIRMADA", "EN_ESPERA", "ATENDIDA", "CANCELADA", "REPROGRAMADA", "NO_ASISTIO")
# Una cita cancelada o reprogramada libera su bloque; las demás lo ocuparon.
OCUPAN_BLOQUE = ("CONFIRMADA", "EN_ESPERA", "ATENDIDA", "NO_ASISTIO")
ASISTIERON = ("EN_ESPERA", "ATENDIDA")
CENTIMO = Decimal("0.01")


class MinutosEntre(FunctionElement):
    """Minutos entre dos marcas de tiempo, calculados por el motor de base de datos."""

    type = Float()
    inherit_cache = True
    name = "minutos_entre"


@compiles(MinutosEntre)
def _minutos_postgresql(elemento, compilador, **kw):
    inicio, fin = (compilador.process(c, **kw) for c in elemento.clauses)
    return f"(EXTRACT(EPOCH FROM ({fin} - {inicio})) / 60.0)"


@compiles(MinutosEntre, "sqlite")
def _minutos_sqlite(elemento, compilador, **kw):
    inicio, fin = (compilador.process(c, **kw) for c in elemento.clauses)
    return f"((julianday({fin}) - julianday({inicio})) * 1440.0)"


@dataclass(frozen=True)
class Filtros:
    desde: date
    hasta: date
    especialidades: tuple[int, ...] = ()
    convenios: tuple[int, ...] = ()

    @property
    def inicio(self) -> datetime:
        return datetime.combine(self.desde, time.min)

    @property
    def fin(self) -> datetime:
        return datetime.combine(self.hasta + timedelta(days=1), time.min)


def filtros(
    desde: date | None = None,
    hasta: date | None = None,
    especialidades: list[int] | None = None,
    convenios: list[int] | None = None,
) -> Filtros:
    hasta = hasta or tiempo.hoy()
    desde = desde or hasta - timedelta(days=RANGO_POR_DEFECTO_DIAS - 1)
    if desde > hasta:
        raise ReglaNegocio("La fecha inicial no puede ser posterior a la fecha final")
    if (hasta - desde).days + 1 > RANGO_MAXIMO_DIAS:
        raise ReglaNegocio(f"El rango de fechas no puede superar {RANGO_MAXIMO_DIAS} días")
    return Filtros(desde, hasta, tuple(sorted(set(especialidades or ()))), tuple(sorted(set(convenios or ()))))


def _porcentaje(parte: int, total: int) -> float | None:
    return round(100 * parte / total, 1) if total else None


def _dinero(valor) -> float:
    return float(Decimal(str(valor or 0)).quantize(CENTIMO, ROUND_HALF_UP))


def _citas(f: Filtros, *columnas) -> Select:
    consulta = (
        select(*columnas)
        .select_from(Cita)
        .join(Medico, Medico.id_medico == Cita.id_medico)
        .where(Cita.fecha_hora_inicio >= f.inicio, Cita.fecha_hora_inicio < f.fin)
    )
    if f.especialidades:
        consulta = consulta.where(Medico.id_especialidad.in_(f.especialidades))
    if f.convenios:
        consulta = consulta.join(Paciente, Paciente.id_paciente == Cita.id_paciente).where(
            Paciente.id_convenio.in_(f.convenios)
        )
    return consulta


def _estados_por_especialidad(db: Session, f: Filtros) -> dict[int, dict[str, int]]:
    consulta = _citas(f, Medico.id_especialidad, Cita.estado, func.count()).group_by(
        Medico.id_especialidad, Cita.estado
    )
    estados: dict[int, dict[str, int]] = defaultdict(lambda: dict.fromkeys(ESTADOS_CITA, 0))
    for id_especialidad, estado, cantidad in db.execute(consulta):
        estados[id_especialidad][estado] = cantidad
    return estados


def _espera_por_especialidad(db: Session, f: Filtros) -> dict[int, tuple[float, int]]:
    # Espera = desde el check-in en admisión hasta que el médico inicia la consulta.
    minutos = MinutosEntre(Cita.hora_llegada, Atencion.inicio_consulta)
    consulta = (
        _citas(f, Medico.id_especialidad, func.avg(minutos), func.count())
        .join(Atencion, Atencion.id_cita == Cita.id_cita)
        .where(
            Atencion.anulado.is_(False),
            Atencion.inicio_consulta.is_not(None),
            Cita.hora_llegada.is_not(None),
            Atencion.inicio_consulta >= Cita.hora_llegada,
        )
        .group_by(Medico.id_especialidad)
    )
    return {fila[0]: (float(fila[1]), fila[2]) for fila in db.execute(consulta)}


def _ocupacion(db: Session, f: Filtros, bloques_por_consultorio: int) -> list[OcupacionConsultorio]:
    consulta = _citas(f, Cita.id_consultorio, func.count()).where(Cita.estado.in_(OCUPAN_BLOQUE))
    ocupados = {fila[0]: fila[1] for fila in db.execute(consulta.group_by(Cita.id_consultorio))}
    consultorios = db.scalars(
        select(Consultorio)
        .where(or_(Consultorio.activo.is_(True), Consultorio.id_consultorio.in_(list(ocupados))))
        .order_by(Consultorio.numero)
    )
    return [
        OcupacionConsultorio(
            id_consultorio=c.id_consultorio,
            consultorio=c.numero,
            piso=c.piso,
            bloques_ocupados=ocupados.get(c.id_consultorio, 0),
            bloques_disponibles=bloques_por_consultorio,
            ocupacion_porcentaje=_porcentaje(ocupados.get(c.id_consultorio, 0), bloques_por_consultorio),
        )
        for c in consultorios
    ]


def _ingresos(db: Session, f: Filtros) -> list[IngresoConvenio]:
    consulta = (
        select(
            Factura.id_convenio,
            func.count(func.distinct(Factura.id_factura)),
            func.sum(FacturaDetalle.monto_cubierto),
            func.sum(FacturaDetalle.copago),
        )
        .join(FacturaDetalle, FacturaDetalle.id_factura == Factura.id_factura)
        .join(Atencion, Atencion.id_atencion == Factura.id_atencion)
        .where(
            Factura.fecha_emision >= f.inicio,
            Factura.fecha_emision < f.fin,
            Factura.estado != "ANULADA",
            Atencion.anulado.is_(False),
        )
        .group_by(Factura.id_convenio)
    )
    if f.especialidades:
        consulta = consulta.join(Medico, Medico.id_medico == Atencion.id_medico).where(
            Medico.id_especialidad.in_(f.especialidades)
        )
    if f.convenios:
        consulta = consulta.where(Factura.id_convenio.in_(f.convenios))
    filas = db.execute(consulta).all()
    nombres = {
        c.id_convenio: c for c in db.scalars(select(Convenio).where(Convenio.id_convenio.in_([r[0] for r in filas])))
    }
    ingresos = []
    for id_convenio, comprobantes, cubierto, copago in filas:
        cubierto, copago = _dinero(cubierto), _dinero(copago)
        convenio = nombres[id_convenio]
        ingresos.append(
            IngresoConvenio(
                id_convenio=id_convenio,
                convenio=convenio.nombre_institucion,
                tipo_convenio=convenio.tipo_convenio,
                comprobantes=comprobantes,
                monto_cubierto=cubierto,
                copago=copago,
                total=_dinero(Decimal(str(cubierto)) + Decimal(str(copago))),
            )
        )
    return sorted(ingresos, key=lambda i: (-i.total, i.convenio))


def _por_especialidad(
    db: Session, estados: dict[int, dict[str, int]], esperas: dict[int, tuple[float, int]]
) -> list[IndicadorEspecialidad]:
    consulta = select(Especialidad.id_especialidad, Especialidad.nombre).where(
        Especialidad.id_especialidad.in_(list(estados))
    )
    nombres = {fila[0]: fila[1] for fila in db.execute(consulta)}
    filas = []
    for id_especialidad, conteo in estados.items():
        con_asistencia = sum(conteo[e] for e in ASISTIERON) + conteo["NO_ASISTIO"]
        promedio, medidas = esperas.get(id_especialidad, (None, 0))
        filas.append(
            IndicadorEspecialidad(
                id_especialidad=id_especialidad,
                especialidad=nombres[id_especialidad],
                citas=sum(conteo.values()),
                atendidas=conteo["ATENDIDA"],
                inasistencias=conteo["NO_ASISTIO"],
                citas_con_asistencia=con_asistencia,
                inasistencia_porcentaje=_porcentaje(conteo["NO_ASISTIO"], con_asistencia),
                atenciones_con_espera=medidas,
                espera_promedio_minutos=round(promedio, 1) if promedio is not None else None,
            )
        )
    return sorted(filas, key=lambda e: e.especialidad)


def calcular(db: Session, f: Filtros) -> TableroGerencial:
    dias = [f.desde + timedelta(days=n) for n in range((f.hasta - f.desde).days + 1)]
    bloques = sum(len(turnos_del_dia(dia)) for dia in dias)
    estados = _estados_por_especialidad(db, f)
    esperas = _espera_por_especialidad(db, f)
    ocupacion = _ocupacion(db, f, bloques)
    ingresos = _ingresos(db, f)

    por_estado = dict.fromkeys(ESTADOS_CITA, 0)
    for conteo in estados.values():
        for estado, cantidad in conteo.items():
            por_estado[estado] += cantidad
    asistieron = sum(por_estado[e] for e in ASISTIERON)
    medidas = sum(n for _, n in esperas.values())
    minutos = sum(promedio * n for promedio, n in esperas.values())
    return TableroGerencial(
        filtros=FiltrosAplicados(
            desde=f.desde,
            hasta=f.hasta,
            especialidades=list(f.especialidades),
            convenios=list(f.convenios),
            dias_con_atencion=sum(1 for dia in dias if turnos_del_dia(dia)),
        ),
        resumen=ResumenIndicadores(
            citas=sum(por_estado.values()),
            citas_por_estado=por_estado,
            ocupacion_porcentaje=_porcentaje(
                sum(o.bloques_ocupados for o in ocupacion), sum(o.bloques_disponibles for o in ocupacion)
            ),
            espera_promedio_minutos=round(minutos / medidas, 1) if medidas else None,
            inasistencia_porcentaje=_porcentaje(por_estado["NO_ASISTIO"], asistieron + por_estado["NO_ASISTIO"]),
            facturado_total=_dinero(sum(Decimal(str(i.total)) for i in ingresos)),
            comprobantes=sum(i.comprobantes for i in ingresos),
        ),
        ocupacion=ocupacion,
        especialidades=_por_especialidad(db, estados, esperas),
        ingresos=ingresos,
        generado_en=tiempo.ahora(),
    )
