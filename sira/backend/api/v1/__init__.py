"""API REST versionada /api/v1 (SAD 5.2.1, capa de aplicación)."""

from fastapi import APIRouter

from . import atenciones, auth, catalogos, citas, facturacion, laboratorio, pacientes, portal, reportes

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(pacientes.router)
api_router.include_router(atenciones.router)
api_router.include_router(citas.router)
api_router.include_router(laboratorio.router)
api_router.include_router(facturacion.router)
api_router.include_router(reportes.router)
api_router.include_router(portal.router)
api_router.include_router(catalogos.router_convenios)
api_router.include_router(catalogos.router_auditoria)
api_router.include_router(catalogos.router_notificaciones)
