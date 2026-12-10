"""Contratos del tablero gerencial: solo cifras agregadas, sin datos de pacientes."""

from datetime import date, datetime

from pydantic import BaseModel, Field


class FiltrosAplicados(BaseModel):
    desde: date
    hasta: date
    especialidades: list[int]
    convenios: list[int]
    dias_con_atencion: int = Field(description="Días de lunes a sábado dentro del rango")


class ResumenIndicadores(BaseModel):
    citas: int
    citas_por_estado: dict[str, int]
    ocupacion_porcentaje: float | None
    espera_promedio_minutos: float | None
    inasistencia_porcentaje: float | None
    facturado_total: float
    comprobantes: int


class OcupacionConsultorio(BaseModel):
    id_consultorio: int
    consultorio: str
    piso: int
    bloques_ocupados: int
    bloques_disponibles: int
    ocupacion_porcentaje: float | None


class IndicadorEspecialidad(BaseModel):
    id_especialidad: int
    especialidad: str
    citas: int
    atendidas: int
    inasistencias: int
    citas_con_asistencia: int = Field(description="Citas en que el paciente llegó o no asistió")
    inasistencia_porcentaje: float | None
    atenciones_con_espera: int
    espera_promedio_minutos: float | None


class IngresoConvenio(BaseModel):
    id_convenio: int
    convenio: str
    tipo_convenio: str
    comprobantes: int
    monto_cubierto: float
    copago: float
    total: float


class TableroGerencial(BaseModel):
    filtros: FiltrosAplicados
    resumen: ResumenIndicadores
    ocupacion: list[OcupacionConsultorio]
    especialidades: list[IndicadorEspecialidad]
    ingresos: list[IngresoConvenio]
    generado_en: datetime
    tiempo_calculo_ms: int = 0
