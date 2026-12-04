from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.modulos.agenda import service as agenda
from backend.modulos.convenios import service as convenios
from backend.modulos.facturacion import service as facturacion
from backend.modulos.facturacion.models import Factura
from backend.modulos.facturacion.schemas import (
    ComprobanteSalida,
    CuentaPorCobrar,
    LineaSalida,
    LiquidacionSalida,
    PendienteSalida,
)
from backend.modulos.hce import service as hce
from backend.modulos.hce.models import Atencion
from backend.modulos.seguridad.dependencias import Contexto, requiere_roles

from . import composicion

router = APIRouter(prefix="/facturacion", tags=["M4 · Facturación y convenios"])

LECTURA = requiere_roles("CAJA", "GERENCIA", tabla="facturas")
SOLO_CAJA = requiere_roles("CAJA", tabla="facturas", parametro_id="id_atencion")


def _codigo_consulta(db: Session, atencion: Atencion) -> str:
    if atencion.tipo_atencion == "TOPICO_URGENCIA":
        return "PRO-TOP-01"
    return composicion.codigo_consulta(agenda.obtener_medico(db, atencion.id_medico))


def _comprobantes(db: Session, facturas: list[Factura]) -> list[ComprobanteSalida]:
    mapa = convenios.mapa_convenios(db)
    salida = []
    for f in facturas:
        cubierto = facturacion.sumar(linea.monto_cubierto for linea in f.lineas)
        copago = facturacion.sumar(linea.copago for linea in f.lineas)
        salida.append(
            ComprobanteSalida(
                id_factura=f.id_factura,
                numero_comprobante=f.numero_comprobante,
                id_atencion=f.id_atencion,
                paciente=hce.obtener_atencion(db, f.id_atencion).paciente.nombre_completo,
                convenio=mapa[f.id_convenio].nombre_institucion,
                estado=f.estado,
                fecha_emision=f.fecha_emision,
                monto_total=facturacion.sumar((cubierto, copago)),
                monto_cubierto=cubierto,
                copago=copago,
            )
        )
    return salida


@router.get("/pendientes", response_model=list[PendienteSalida], summary="Atenciones finalizadas sin comprobante")
def pendientes(_: Contexto = Depends(LECTURA), db: Session = Depends(get_db)):
    atenciones = facturacion.atenciones_pendientes(db)
    medicos = agenda.medicos_por_ids(db, {a.id_medico for a in atenciones})
    mapa = convenios.mapa_convenios(db)
    return [
        PendienteSalida(
            id_atencion=a.id_atencion,
            fecha=a.fecha,
            paciente=a.paciente.nombre_completo,
            documento=a.paciente.numero_documento,
            medico=medicos[a.id_medico].nombre_completo,
            convenio=mapa[a.paciente.id_convenio].nombre_institucion,
        )
        for a in atenciones
    ]


@router.get(
    "/atenciones/{id_atencion}/liquidacion",
    response_model=LiquidacionSalida,
    summary="Calcular cobertura y copago según el tarifario del convenio (HU11)",
    responses={409: {"description": "Atención en curso, anulada o ya facturada"}},
)
def liquidacion(id_atencion: int, _: Contexto = Depends(SOLO_CAJA), db: Session = Depends(get_db)):
    atencion = hce.obtener_atencion(db, id_atencion)
    convenio, lineas = facturacion.liquidar(db, atencion, _codigo_consulta(db, atencion))
    cubierto = facturacion.sumar(linea["monto_cubierto"] for linea in lineas)
    copago = facturacion.sumar(linea["copago"] for linea in lineas)
    return LiquidacionSalida(
        id_atencion=id_atencion,
        fecha=atencion.fecha,
        paciente=atencion.paciente.nombre_completo,
        documento=atencion.paciente.numero_documento,
        convenio=convenio.nombre_institucion,
        tipo_convenio=convenio.tipo_convenio,
        lineas=[LineaSalida(**linea) for linea in lineas],
        monto_total=facturacion.sumar((cubierto, copago)),
        monto_cubierto=cubierto,
        copago=copago,
    )


@router.post(
    "/atenciones/{id_atencion}/comprobante",
    status_code=201,
    response_model=ComprobanteSalida,
    summary="Emitir el comprobante y registrar la cuenta por cobrar (HU11)",
    responses={409: {"description": "Atención en curso, anulada o ya facturada"}},
)
def emitir_comprobante(id_atencion: int, ctx: Contexto = Depends(SOLO_CAJA), db: Session = Depends(get_db)):
    atencion = hce.obtener_atencion(db, id_atencion)
    factura = facturacion.emitir(db, ctx, atencion, _codigo_consulta(db, atencion))
    db.commit()
    return _comprobantes(db, [factura])[0]


@router.get("/comprobantes", response_model=list[ComprobanteSalida], summary="Comprobantes emitidos")
def comprobantes(_: Contexto = Depends(LECTURA), db: Session = Depends(get_db)):
    return _comprobantes(db, facturacion.listar(db))


@router.get(
    "/cuentas-por-cobrar", response_model=list[CuentaPorCobrar], summary="Saldo pendiente por aseguradora"
)
def cuentas_por_cobrar(_: Contexto = Depends(LECTURA), db: Session = Depends(get_db)):
    return [
        CuentaPorCobrar(
            id_convenio=c.id_convenio, convenio=c.nombre_institucion, comprobantes=n, monto_por_cobrar=monto
        )
        for c, n, monto in facturacion.cuentas_por_cobrar(db)
    ]
