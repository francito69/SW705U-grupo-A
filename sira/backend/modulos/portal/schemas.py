"""Contratos de entrada y salida de M6."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from backend.modulos.hce.schemas import Documento, Filiacion


class AccesoCrear(Documento, Filiacion):
    fecha_nacimiento: date
    telefono: str
    password: str = Field(min_length=8, max_length=72)


class PerfilPortal(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    nombre_completo: str
    tipo_documento: str
    numero_documento: str
    fecha_nacimiento: date
    telefono: str
    email: str | None
    direccion: str | None
    alergias: str | None
    convenio: str | None = None


class ContactoActualizar(Filiacion):
    telefono: str
    email: EmailStr | None = None
    direccion: str | None = Field(default=None, max_length=200)


class TurnoPortal(BaseModel):
    inicio: datetime
    libre: bool


class MedicoPortal(BaseModel):
    id_medico: int
    nombre_completo: str
    cmp: str
    turnos: list[TurnoPortal]


class DisponibilidadPortal(BaseModel):
    fecha: date
    especialidad: str
    mensaje: str | None
    medicos: list[MedicoPortal]


class CitaPortalCrear(BaseModel):
    id_medico: int
    fecha_hora_inicio: datetime = Field(description="Inicio del bloque de 30 minutos (hora de Lima)")


class CitaPortal(BaseModel):
    id_cita: int
    fecha_hora_inicio: datetime
    estado: str
    especialidad: str
    medico: str
    consultorio: str
    piso: int
    cancelable: bool


class RecetaPortal(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    medicamento: str
    presentacion: str
    frecuencia: str
    duracion: str


class ResultadoPortal(BaseModel):
    id_orden: int
    examen: str
    tipo: str
    fecha: datetime
    informe: str


class AtencionPortal(BaseModel):
    id_atencion: int
    fecha: datetime
    especialidad: str
    medico: str
    motivo: str | None
    diagnosticos: list[str]
    indicaciones: str | None
    recetas: list[RecetaPortal]
    resultados: list[ResultadoPortal]
