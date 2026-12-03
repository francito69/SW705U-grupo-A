"""M3 - Órdenes de examen (HU09) y carga de resultados (HU10)."""

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.core import tiempo
from backend.core.errores import Conflicto, NoEncontrado, ReglaNegocio
from backend.modulos.auditoria import service as auditoria
from backend.modulos.convenios.models import ServicioMedico
from backend.modulos.hce.models import Atencion

from . import almacen
from .models import OrdenExamen, Resultado

TIPOS_EXAMEN = ("LABORATORIO", "IMAGENES")
ESTADOS = ("SOLICITADO", "EN_PROCESO", "COMPLETADO", "ANULADO")
HORAS_OBJETIVO = 4


def catalogo(db: Session) -> list[ServicioMedico]:
    return list(
        db.scalars(
            select(ServicioMedico)
            .where(ServicioMedico.tipo_servicio.in_(TIPOS_EXAMEN), ServicioMedico.activo.is_(True))
            .order_by(ServicioMedico.tipo_servicio.desc(), ServicioMedico.nombre_servicio)
        )
    )


def validar_examenes(db: Session, pedidos: list[dict]) -> list[tuple[ServicioMedico, str | None]]:
    disponibles = {s.codigo_servicio: s for s in catalogo(db)}
    faltantes = [p["codigo_servicio"] for p in pedidos if p["codigo_servicio"] not in disponibles]
    if faltantes:
        raise ReglaNegocio(f"Examen no disponible en el catálogo: {', '.join(faltantes)}", campo="ordenes")
    return [(disponibles[p["codigo_servicio"]], p.get("indicaciones_clinicas")) for p in pedidos]


def crear_ordenes(db: Session, actor, id_atencion: int, pedidos: list[dict]) -> list[OrdenExamen]:
    ordenes = []
    for servicio, indicaciones in validar_examenes(db, pedidos):
        orden = OrdenExamen(
            codigo_orden=uuid.uuid4().hex[:20],
            id_atencion=id_atencion,
            id_servicio=servicio.id_servicio,
            indicaciones_clinicas=indicaciones,
        )
        db.add(orden)
        db.flush()
        orden.codigo_orden = f"ORD-{tiempo.hoy().year}-{orden.id_orden:05d}"
        db.flush()
        auditoria.registrar(
            db,
            actor,
            "ordenes_examen",
            orden.id_orden,
            "INSERT",
            despues={"codigo_orden": orden.codigo_orden, "examen": servicio.codigo_servicio},
        )
        ordenes.append(orden)
    return ordenes


def obtener_orden(db: Session, id_orden: int) -> OrdenExamen:
    orden = db.get(OrdenExamen, id_orden)
    if orden is None:
        raise NoEncontrado("Orden de examen no encontrada")
    return orden


def listar_ordenes(
    db: Session, estado: str | None = None, limite: int = 100, id_medico: int | None = None
) -> list[OrdenExamen]:
    consulta = (
        select(OrdenExamen)
        .join(Atencion, Atencion.id_atencion == OrdenExamen.id_atencion)
        .where(Atencion.anulado.is_(False))
        .options(selectinload(OrdenExamen.resultado))
    )
    if id_medico is not None:
        consulta = consulta.where(Atencion.id_medico == id_medico)
    if estado:
        consulta = consulta.where(OrdenExamen.estado == estado)
    return list(
        db.scalars(consulta.order_by(OrdenExamen.fecha_solicitud.desc(), OrdenExamen.id_orden.desc()).limit(limite))
    )


def ordenes_por_atenciones(db: Session, ids: set[int]) -> dict[int, list[OrdenExamen]]:
    agrupadas: dict[int, list[OrdenExamen]] = {}
    if not ids:
        return agrupadas
    consulta = select(OrdenExamen).where(OrdenExamen.id_atencion.in_(ids)).order_by(OrdenExamen.id_orden)
    for orden in db.scalars(consulta.options(selectinload(OrdenExamen.resultado))):
        agrupadas.setdefault(orden.id_atencion, []).append(orden)
    return agrupadas


def servicios_por_ids(db: Session, ids: set[int]) -> dict[int, ServicioMedico]:
    if not ids:
        return {}
    return {s.id_servicio: s for s in db.scalars(select(ServicioMedico).where(ServicioMedico.id_servicio.in_(ids)))}


def tomar_muestra(db: Session, actor, id_orden: int) -> OrdenExamen:
    orden = obtener_orden(db, id_orden)
    if orden.estado != "SOLICITADO":
        raise Conflicto(f"Solo se procesa una orden solicitada (estado actual: {orden.estado})")
    orden.estado = "EN_PROCESO"
    db.flush()
    auditoria.registrar(
        db, actor, "ordenes_examen", id_orden, "UPDATE", antes={"estado": "SOLICITADO"}, despues={"estado": "EN_PROCESO"}
    )
    return orden


def registrar_resultado(
    db: Session, actor, id_orden: int, informe: str, fecha_toma_muestra: datetime, contenido: bytes
) -> OrdenExamen:
    orden = obtener_orden(db, id_orden)
    if orden.estado != "EN_PROCESO":
        raise Conflicto(f"La orden debe estar en proceso (estado actual: {orden.estado})")
    informe = informe.strip()
    if len(informe) < 10:
        raise ReglaNegocio("El informe debe tener al menos 10 caracteres", campo="informe_diagnostico")
    ahora = tiempo.ahora()
    if fecha_toma_muestra.tzinfo is not None:
        fecha_toma_muestra = fecha_toma_muestra.astimezone(tiempo.ZONA_LIMA)
    toma = fecha_toma_muestra.replace(tzinfo=None, microsecond=0)
    if toma > ahora:
        raise ReglaNegocio("La toma de muestra no puede ser futura", campo="fecha_toma_muestra")
    if toma < orden.fecha_solicitud.replace(second=0):
        raise ReglaNegocio("La toma de muestra no puede ser anterior a la orden", campo="fecha_toma_muestra")
    ruta, huella = almacen.guardar(orden.codigo_orden, contenido)
    resultado = Resultado(
        id_orden=id_orden,
        informe_diagnostico=informe,
        ruta_archivo_privado=ruta,
        hash_archivo=huella,
        fecha_toma_muestra=toma,
        fecha_resultado=ahora,
        id_validador=actor.id_usuario,
    )
    db.add(resultado)
    orden.estado = "COMPLETADO"
    db.flush()
    db.refresh(orden)
    auditoria.registrar(
        db, actor, "resultados", resultado.id_resultado, "INSERT", despues={"id_orden": id_orden, "hash": huella}
    )
    return orden


def horas_respuesta(resultado: Resultado) -> float:
    return round((resultado.fecha_resultado - resultado.fecha_toma_muestra).total_seconds() / 3600, 2)
