from datetime import date
from time import perf_counter

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.modulos.reportes import service as reportes
from backend.modulos.reportes.schemas import TableroGerencial
from backend.modulos.seguridad.dependencias import Contexto, requiere_roles

router = APIRouter(prefix="/reportes", tags=["M5 · Reportes gerenciales"])


@router.get(
    "/indicadores",
    response_model=TableroGerencial,
    summary="Ocupación, espera, inasistencia e ingresos del periodo (HU13)",
    responses={422: {"description": "Rango de fechas invertido o mayor a 366 días"}},
)
def indicadores(
    desde: date | None = Query(default=None, description="Por defecto, 29 días antes de la fecha final"),
    hasta: date | None = Query(default=None, description="Por defecto, hoy"),
    especialidades: list[int] = Query(default=[], description="Repetible; vacío incluye todas"),
    convenios: list[int] = Query(default=[], description="Repetible; vacío incluye todos"),
    _: Contexto = Depends(requiere_roles("GERENCIA")),
    db: Session = Depends(get_db),
):
    inicio = perf_counter()
    tablero = reportes.calcular(db, reportes.filtros(desde, hasta, especialidades, convenios))
    tablero.tiempo_calculo_ms = round((perf_counter() - inicio) * 1000)
    return tablero
