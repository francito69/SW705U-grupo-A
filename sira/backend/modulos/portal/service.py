"""M6 - Portal del paciente (HU14): autoservicio con las mismas reglas de la agenda."""

from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.core import tiempo
from backend.core.errores import Conflicto, NoEncontrado, Prohibido, ReglaNegocio
from backend.modulos.agenda import service as agenda
from backend.modulos.agenda.models import Cita
from backend.modulos.hce import service as hce
from backend.modulos.hce.models import Paciente
from backend.modulos.seguridad import service as seguridad
from backend.modulos.seguridad.models import Rol, Usuario

ROL = "PACIENTE"
CANAL = "PORTAL_WEB"
MOTIVO_CANCELACION = "Cancelada por el paciente desde el portal"


def vincular_usuario(db: Session, paciente: Paciente, password_hash: str) -> Usuario:
    """Crea la cuenta del paciente; el usuario se forma con su documento, por ejemplo dni.45892014."""
    username = f"{paciente.tipo_documento}.{paciente.numero_documento}".lower()
    usuario = Usuario(
        username=username,
        # El correo del paciente es opcional y puede repetirse en una familia; el de la cuenta no.
        email=f"{username}@portal.sanrafael.test",
        password_hash=password_hash,
        rol=db.scalars(select(Rol).where(Rol.nombre == ROL)).one(),
    )
    db.add(usuario)
    db.flush()
    paciente.id_usuario = usuario.id_usuario
    db.flush()
    return usuario


def crear_acceso(
    db: Session, *, tipo_documento: str, numero_documento: str, fecha_nacimiento: date, telefono: str, password: str
) -> Usuario:
    encontrados = hce.buscar_pacientes(db, tipo_documento=tipo_documento, numero_documento=numero_documento, limite=1)
    paciente = encontrados[0] if encontrados else None
    if paciente is None or (paciente.fecha_nacimiento, paciente.telefono) != (fecha_nacimiento, telefono):
        raise ReglaNegocio("Los datos no coinciden con un paciente registrado. Verifíquelos o llame a admisión")
    if paciente.id_usuario is not None:
        raise Conflicto("Ya tiene acceso al portal. Ingrese con su contraseña")
    try:
        return vincular_usuario(db, paciente, seguridad.hash_password(password))
    except IntegrityError:
        db.rollback()
        raise Conflicto("Ya tiene acceso al portal. Ingrese con su contraseña") from None


def paciente_actual(db: Session, ctx) -> Paciente:
    paciente = db.scalar(select(Paciente).where(Paciente.id_usuario == ctx.id_usuario))
    if paciente is None or not paciente.activo:
        raise Prohibido("Su cuenta no está vinculada a un paciente activo")
    return paciente


def disponibilidad(db: Session, fecha: date, id_especialidad: int) -> dict:
    datos = agenda.disponibilidad(db, fecha, id_especialidad)
    ahora = tiempo.ahora()
    for medico in datos["medicos"]:
        medico["turnos"] = [
            {"inicio": t["inicio"], "libre": t["estado"] == "LIBRE"} for t in medico["turnos"] if t["inicio"] > ahora
        ]
    return datos


def reservar(db: Session, ctx, id_medico: int, inicio: datetime) -> Cita:
    paciente = paciente_actual(db, ctx)
    inicio = agenda.validar_horario(inicio)
    especialidad = agenda.obtener_medico(db, id_medico).id_especialidad
    medicos = agenda.disponibilidad(db, inicio.date(), especialidad, id_medico)["medicos"]
    turno = next((t for m in medicos for t in m["turnos"] if t["inicio"] == inicio and t["estado"] == "LIBRE"), None)
    if turno is None:
        raise Conflicto("El horario ya no está disponible, elija otro")
    return agenda.crear_cita(
        db,
        ctx,
        paciente=paciente,
        id_medico=id_medico,
        id_consultorio=turno["id_consultorio_sugerido"],
        inicio=inicio,
        canal=CANAL,
        enviar_recordatorio=True,
    )


def es_cancelable(cita: Cita) -> bool:
    return cita.estado == "CONFIRMADA" and cita.fecha_hora_inicio > tiempo.ahora()


def cancelar(db: Session, ctx, id_cita: int) -> Cita:
    paciente = paciente_actual(db, ctx)
    cita = agenda.obtener_cita(db, id_cita)
    if cita.id_paciente != paciente.id_paciente:
        raise NoEncontrado(f"No existe la cita {id_cita}")
    if not es_cancelable(cita):
        raise Conflicto("Solo puede cancelar citas confirmadas que aún no empiezan")
    return agenda.cancelar(db, ctx, id_cita, MOTIVO_CANCELACION, paciente)
