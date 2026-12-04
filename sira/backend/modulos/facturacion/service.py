"""M4 - Liquidación de atenciones y comprobantes (HU11)."""

import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.core import tiempo
from backend.core.errores import Conflicto, ReglaNegocio
from backend.modulos.auditoria import service as auditoria
from backend.modulos.convenios import service as convenios
from backend.modulos.convenios.models import Convenio, ServicioMedico
from backend.modulos.hce.models import Atencion
from backend.modulos.laboratorio import service as laboratorio

from .models import Factura, FacturaDetalle

POR_COBRAR = ("EMITIDA", "OBSERVADA")


def sumar(montos) -> float:
    return float(sum((Decimal(str(m)) for m in montos), Decimal("0.00")))


def atenciones_pendientes(db: Session, limite: int = 100) -> list[Atencion]:
    consulta = select(Atencion).where(
        Atencion.estado == "FINALIZADA",
        Atencion.anulado.is_(False),
        Atencion.id_atencion.not_in(select(Factura.id_atencion)),
    )
    return list(db.scalars(consulta.order_by(Atencion.creado_en.desc(), Atencion.id_atencion.desc()).limit(limite)))


def _validar(db: Session, atencion: Atencion) -> Convenio:
    if atencion.anulado:
        raise Conflicto("La atención está anulada: no se puede liquidar")
    if atencion.estado != "FINALIZADA":
        raise Conflicto("Solo se liquida una atención finalizada")
    if db.scalar(select(Factura.id_factura).where(Factura.id_atencion == atencion.id_atencion)):
        raise Conflicto("La atención ya tiene un comprobante")
    convenio = convenios.obtener_convenio(db, atencion.paciente.id_convenio)
    if convenio is None or not convenio.activo:
        raise ReglaNegocio("El convenio del paciente no está activo")
    return convenio


def liquidar(db: Session, atencion: Atencion, codigo_consulta: str) -> tuple[Convenio, list[dict]]:
    convenio = _validar(db, atencion)
    servicios = {s.id_servicio: s for s in db.scalars(select(ServicioMedico))}
    ordenes = laboratorio.ordenes_por_atenciones(db, {atencion.id_atencion}).get(atencion.id_atencion, [])
    pedidos = [(codigo_consulta, None)]
    pedidos += [(servicios[o.id_servicio].codigo_servicio, o.id_orden) for o in ordenes if o.estado != "ANULADO"]
    por_codigo = {s.codigo_servicio: s for s in servicios.values()}
    lineas = []
    for codigo, id_orden in pedidos:
        estimado = convenios.estimar_copago(db, convenio.id_convenio, codigo, atencion.fecha.date())
        if not estimado:
            raise ReglaNegocio(f"El servicio {codigo} no está en el catálogo")
        lineas.append(
            {
                "id_servicio": por_codigo[codigo].id_servicio,
                "id_orden": id_orden,
                "codigo_servicio": codigo,
                "servicio": estimado["nombre_servicio"],
                "precio_unitario": estimado["precio"],
                "monto_cubierto": estimado["monto_cubierto"],
                "copago": estimado["copago"],
                "tarifario_vigente": estimado["tarifario_vigente"],
            }
        )
    return convenio, lineas


def emitir(db: Session, actor, atencion: Atencion, codigo_consulta: str) -> Factura:
    convenio, lineas = liquidar(db, atencion, codigo_consulta)
    factura = Factura(
        numero_comprobante=uuid.uuid4().hex[:25],
        id_atencion=atencion.id_atencion,
        id_convenio=convenio.id_convenio,
        creado_por=actor.id_usuario,
    )
    factura.lineas = [
        FacturaDetalle(
            id_servicio=linea["id_servicio"],
            id_orden=linea["id_orden"],
            precio_unitario=linea["precio_unitario"],
            monto_cubierto=linea["monto_cubierto"],
            copago=linea["copago"],
        )
        for linea in lineas
    ]
    db.add(factura)
    db.flush()
    factura.numero_comprobante = f"LIQ-{tiempo.hoy().year}-{factura.id_factura:06d}"
    db.flush()
    auditoria.registrar(
        db,
        actor,
        "facturas",
        factura.id_factura,
        "INSERT",
        despues={"numero_comprobante": factura.numero_comprobante, "copago": sumar(linea["copago"] for linea in lineas)},
    )
    return factura


def listar(db: Session, limite: int = 100) -> list[Factura]:
    return list(db.scalars(select(Factura).order_by(Factura.id_factura.desc()).limit(limite)))


def cuentas_por_cobrar(db: Session) -> list[tuple[Convenio, int, float]]:
    consulta = (
        select(Factura)
        .join(Atencion, Atencion.id_atencion == Factura.id_atencion)
        .where(Factura.estado.in_(POR_COBRAR), Atencion.anulado.is_(False))
    )
    montos: dict[int, list[float]] = {}
    for factura in db.scalars(consulta):
        cubierto = sumar(linea.monto_cubierto for linea in factura.lineas)
        if cubierto > 0:
            montos.setdefault(factura.id_convenio, []).append(cubierto)
    mapa = convenios.mapa_convenios(db)
    return [(mapa[i], len(v), sumar(v)) for i, v in sorted(montos.items())]
