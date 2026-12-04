"""Contratos de salida de facturación: sin contenido clínico."""

from datetime import datetime

from pydantic import BaseModel


class PendienteSalida(BaseModel):
    id_atencion: int
    fecha: datetime
    paciente: str
    documento: str
    medico: str
    convenio: str


class LineaSalida(BaseModel):
    codigo_servicio: str
    servicio: str
    precio_unitario: float
    monto_cubierto: float
    copago: float
    tarifario_vigente: bool


class LiquidacionSalida(BaseModel):
    id_atencion: int
    fecha: datetime
    paciente: str
    documento: str
    convenio: str
    tipo_convenio: str
    lineas: list[LineaSalida]
    monto_total: float
    monto_cubierto: float
    copago: float


class ComprobanteSalida(BaseModel):
    id_factura: int
    numero_comprobante: str
    id_atencion: int
    paciente: str
    convenio: str
    estado: str
    fecha_emision: datetime
    monto_total: float
    monto_cubierto: float
    copago: float


class CuentaPorCobrar(BaseModel):
    id_convenio: int
    convenio: str
    comprobantes: int
    monto_por_cobrar: float
