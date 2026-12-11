from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile
from sqlalchemy.orm import Session

from backend.core.errores import NoEncontrado, Prohibido
from backend.database import get_db
from backend.modulos.agenda import service as agenda
from backend.modulos.auditoria import service as auditoria
from backend.modulos.hce import service as hce
from backend.modulos.laboratorio import almacen
from backend.modulos.laboratorio import service as laboratorio
from backend.modulos.laboratorio.models import OrdenExamen
from backend.modulos.laboratorio.schemas import ExamenSalida, OrdenSalida
from backend.modulos.notificaciones import service as notificaciones
from backend.modulos.seguridad.dependencias import Contexto, requiere_roles
from backend.modulos.seguridad.models import Usuario

from . import composicion

router = APIRouter(prefix="/laboratorio", tags=["M3 · Laboratorio e imágenes"])

CONSULTA = requiere_roles("LABORATORIO", "MEDICO", tabla="ordenes_examen")
SOLO_LABORATORIO = requiere_roles("LABORATORIO", tabla="ordenes_examen", parametro_id="id_orden")
ARCHIVO = requiere_roles("LABORATORIO", "MEDICO", tabla="resultados", parametro_id="id_orden")
Estado = Literal["SOLICITADO", "EN_PROCESO", "COMPLETADO", "ANULADO"]


@router.get("/examenes", response_model=list[ExamenSalida], summary="Catálogo de exámenes disponibles")
def listar_examenes(_: Contexto = Depends(CONSULTA), db: Session = Depends(get_db)):
    return laboratorio.catalogo(db)


@router.get("/ordenes", response_model=list[OrdenSalida], summary="Bandeja de órdenes (HU09)")
def listar_ordenes(
    estado: Estado | None = None,
    limite: int = Query(default=100, ge=1, le=300),
    ctx: Contexto = Depends(CONSULTA),
    db: Session = Depends(get_db),
):
    id_medico = composicion.medico_actual(db, ctx).id_medico if ctx.rol == "MEDICO" else None
    return composicion.ordenes_salida(db, laboratorio.listar_ordenes(db, estado, limite, id_medico))


@router.post(
    "/ordenes/{id_orden}/tomar-muestra",
    response_model=OrdenSalida,
    summary="Marcar la orden en proceso",
    responses={409: {"description": "La orden no está solicitada"}},
)
def tomar_muestra(id_orden: int, ctx: Contexto = Depends(SOLO_LABORATORIO), db: Session = Depends(get_db)):
    orden = laboratorio.tomar_muestra(db, ctx, id_orden)
    db.commit()
    return composicion.ordenes_salida(db, [orden])[0]


@router.post(
    "/ordenes/{id_orden}/resultado",
    status_code=201,
    response_model=OrdenSalida,
    summary="Registrar informe y archivo del resultado y avisar al médico (HU10)",
    responses={409: {"description": "La orden no está en proceso"}, 422: {"description": "Archivo o datos no válidos"}},
)
def registrar_resultado(
    id_orden: int,
    informe_diagnostico: str = Form(max_length=5000),
    fecha_toma_muestra: datetime = Form(),
    archivo: UploadFile = File(),
    ctx: Contexto = Depends(SOLO_LABORATORIO),
    db: Session = Depends(get_db),
):
    contenido = archivo.file.read(almacen.TAMANO_MAXIMO + 1)
    orden = laboratorio.registrar_resultado(db, ctx, id_orden, informe_diagnostico, fecha_toma_muestra, contenido)
    atencion = hce.obtener_atencion(db, orden.id_atencion)
    medico = agenda.obtener_medico(db, atencion.id_medico)
    usuario = db.get(Usuario, medico.id_usuario) if medico.id_usuario else None
    if usuario is not None:
        notificaciones.encolar(
            db,
            id_cita=atencion.id_cita,
            tipo_evento="AVISO_RESULTADO",
            canal="EMAIL",
            destinatario=usuario.email,
            mensaje=f"SIRA: el resultado de la orden {orden.codigo_orden} ya está en la historia clínica.",
            programado_para=orden.resultado.fecha_resultado,
        )
    db.commit()
    return composicion.ordenes_salida(db, [orden])[0]


def respuesta_archivo(db: Session, ctx: Contexto, orden: OrdenExamen) -> Response:
    if orden.resultado is None:
        raise NoEncontrado("La orden todavía no tiene resultado")
    if hce.obtener_atencion(db, orden.id_atencion).anulado:
        raise Prohibido("La atención de esta orden está anulada")
    contenido, tipo = almacen.leer(orden.resultado.ruta_archivo_privado, orden.resultado.hash_archivo)
    auditoria.registrar(db, ctx, "resultados", orden.resultado.id_resultado, "SELECT")
    db.commit()
    nombre = f"{orden.codigo_orden}.{'pdf' if tipo == 'application/pdf' else 'jpg'}"
    return Response(contenido, media_type=tipo, headers={"Content-Disposition": f'attachment; filename="{nombre}"'})


@router.get("/ordenes/{id_orden}/resultado/archivo", summary="Descargar el archivo privado del resultado")
def descargar_resultado(id_orden: int, ctx: Contexto = Depends(ARCHIVO), db: Session = Depends(get_db)):
    return respuesta_archivo(db, ctx, laboratorio.obtener_orden(db, id_orden))
