from datetime import date

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from backend.core.errores import NoEncontrado
from backend.database import get_db
from backend.modulos.agenda import service as agenda
from backend.modulos.agenda.models import Cita
from backend.modulos.auditoria import service as auditoria
from backend.modulos.convenios import service as convenios
from backend.modulos.hce import service as hce
from backend.modulos.hce.models import Paciente
from backend.modulos.laboratorio import service as laboratorio
from backend.modulos.portal import service as portal
from backend.modulos.portal.schemas import (
    AccesoCrear,
    AtencionPortal,
    CitaPortal,
    CitaPortalCrear,
    ContactoActualizar,
    DisponibilidadPortal,
    PerfilPortal,
    RecetaPortal,
    ResultadoPortal,
)
from backend.modulos.seguridad.dependencias import Contexto, ip_cliente, requiere_roles
from backend.modulos.seguridad.schemas import TokenSalida

from .auth import abrir_sesion
from .laboratorio import respuesta_archivo

router = APIRouter(prefix="/portal", tags=["M6 · Portal del paciente"])

SOLO_PACIENTE = requiere_roles(portal.ROL)
MAXIMO_ATENCIONES = 100


def _perfil(db: Session, paciente: Paciente) -> PerfilPortal:
    convenio = convenios.obtener_convenio(db, paciente.id_convenio)
    return PerfilPortal.model_validate(
        {
            **{c: getattr(paciente, c) for c in PerfilPortal.model_fields if c != "convenio"},
            "convenio": convenio.nombre_institucion if convenio else None,
        }
    )


def _cita(cita: Cita) -> CitaPortal:
    return CitaPortal(
        id_cita=cita.id_cita,
        fecha_hora_inicio=cita.fecha_hora_inicio,
        estado=cita.estado,
        especialidad=cita.medico.especialidad.nombre,
        medico=cita.medico.nombre_completo,
        consultorio=cita.consultorio.numero,
        piso=cita.consultorio.piso,
        cancelable=portal.es_cancelable(cita),
    )


@router.post(
    "/acceso",
    status_code=201,
    response_model=TokenSalida,
    summary="Crear la contraseña de un paciente ya registrado en la clínica",
    responses={
        409: {"description": "El paciente ya tiene acceso"},
        422: {"description": "Los datos no coinciden con un paciente registrado"},
    },
)
def crear_acceso(datos: AccesoCrear, request: Request, db: Session = Depends(get_db)):
    usuario = portal.crear_acceso(db, **datos.model_dump())
    auditoria.registrar(
        db,
        Contexto(usuario=usuario, ip=ip_cliente(request)),
        "usuarios",
        usuario.id_usuario,
        "INSERT",
        despues={"username": usuario.username, "rol": portal.ROL},
    )
    db.commit()
    return abrir_sesion(db, usuario)


@router.get("/perfil", response_model=PerfilPortal, summary="Datos del paciente autenticado")
def obtener_perfil(ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)):
    return _perfil(db, portal.paciente_actual(db, ctx))


@router.put("/perfil", response_model=PerfilPortal, summary="Actualizar los datos de contacto propios")
def actualizar_contacto(
    datos: ContactoActualizar, ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)
):
    paciente = portal.paciente_actual(db, ctx)
    hce.actualizar_filiacion(db, ctx, paciente.id_paciente, datos.model_dump())
    db.commit()
    return _perfil(db, paciente)


@router.get("/disponibilidad", response_model=DisponibilidadPortal, summary="Turnos por médico en una fecha (HU14)")
def consultar_disponibilidad(
    fecha: date, id_especialidad: int, _: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)
):
    return portal.disponibilidad(db, fecha, id_especialidad)


@router.get("/mis-citas", response_model=list[CitaPortal], summary="Citas propias, de la más reciente a la más antigua")
def listar_mis_citas(ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)):
    paciente = portal.paciente_actual(db, ctx)
    return [_cita(c) for c in agenda.listar_citas(db, id_paciente=paciente.id_paciente)]


@router.post(
    "/citas",
    status_code=201,
    response_model=CitaPortal,
    summary="Reservar una cita en línea (HU14)",
    responses={409: {"description": "El horario ya no está disponible"}, 422: {"description": "Horario no válido"}},
)
def reservar_cita(datos: CitaPortalCrear, ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)):
    return _cita(portal.reservar(db, ctx, datos.id_medico, datos.fecha_hora_inicio))


@router.post(
    "/citas/{id_cita}/cancelar",
    response_model=CitaPortal,
    summary="Cancelar una cita propia y liberar el turno",
    responses={404: {"description": "La cita no es del paciente"}, 409: {"description": "La cita ya no se puede cancelar"}},
)
def cancelar_cita(id_cita: int, ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)):
    cita = portal.cancelar(db, ctx, id_cita)
    db.commit()
    return _cita(cita)


@router.get("/atenciones", response_model=list[AtencionPortal], summary="Historial, recetas y resultados propios")
def listar_atenciones(ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)):
    id_paciente = portal.paciente_actual(db, ctx).id_paciente
    _, _, todas = hce.historia_clinica(db, ctx, id_paciente, MAXIMO_ATENCIONES, 0)
    db.commit()
    atenciones = [a for a in todas if a.estado == "FINALIZADA" and not a.anulado]
    medicos = agenda.medicos_por_ids(db, {a.id_medico for a in atenciones})
    ordenes = laboratorio.ordenes_por_atenciones(db, {a.id_atencion for a in atenciones})
    servicios = laboratorio.servicios_por_ids(db, {o.id_servicio for lista in ordenes.values() for o in lista})
    return [
        AtencionPortal(
            id_atencion=a.id_atencion,
            fecha=a.fecha,
            especialidad=medicos[a.id_medico].especialidad.nombre,
            medico=medicos[a.id_medico].nombre_completo,
            motivo=a.motivo_consulta,
            diagnosticos=[d.diagnostico.descripcion for d in a.diagnosticos],
            indicaciones=a.indicaciones,
            recetas=[RecetaPortal.model_validate(p) for p in a.prescripciones],
            resultados=[
                ResultadoPortal(
                    id_orden=o.id_orden,
                    examen=servicios[o.id_servicio].nombre_servicio,
                    tipo=servicios[o.id_servicio].tipo_servicio,
                    fecha=o.resultado.fecha_resultado,
                    informe=o.resultado.informe_diagnostico,
                )
                for o in ordenes.get(a.id_atencion, [])
                if o.resultado is not None
            ],
        )
        for a in atenciones
    ]


@router.get("/resultados/{id_orden}/archivo", summary="Descargar el archivo de un resultado propio")
def descargar_resultado(id_orden: int, ctx: Contexto = Depends(SOLO_PACIENTE), db: Session = Depends(get_db)):
    orden = laboratorio.obtener_orden(db, id_orden)
    if hce.obtener_atencion(db, orden.id_atencion).id_paciente != portal.paciente_actual(db, ctx).id_paciente:
        raise NoEncontrado("Orden de examen no encontrada")
    return respuesta_archivo(db, ctx, orden)
