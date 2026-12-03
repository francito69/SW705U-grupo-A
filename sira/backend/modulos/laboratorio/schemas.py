"""Contratos de entrada y salida de M3."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ExamenSalida(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    codigo_servicio: str
    nombre_servicio: str
    tipo_servicio: str


class ResultadoSalida(BaseModel):
    informe_diagnostico: str
    fecha_toma_muestra: datetime
    fecha_resultado: datetime
    horas_respuesta: float
    dentro_de_plazo: bool


class OrdenSalida(BaseModel):
    id_orden: int
    codigo_orden: str
    id_atencion: int
    id_paciente: int
    paciente: str
    documento: str
    medico: str
    codigo_servicio: str
    examen: str
    tipo_servicio: str
    indicaciones_clinicas: str | None
    estado: str
    fecha_solicitud: datetime
    resultado: ResultadoSalida | None
