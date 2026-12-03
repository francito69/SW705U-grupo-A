from datetime import datetime

from sqlalchemy import CHAR, CheckConstraint, DateTime, ForeignKey, Index, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.core import tiempo
from backend.database import Base


class OrdenExamen(Base):
    __tablename__ = "ordenes_examen"
    __table_args__ = (
        CheckConstraint(
            "estado IN ('SOLICITADO', 'EN_PROCESO', 'COMPLETADO', 'ANULADO')", name="ck_ordenes_estado"
        ),
        Index("idx_ordenes_atencion", "id_atencion"),
        Index("idx_ordenes_estado", "estado", "fecha_solicitud"),
    )

    id_orden: Mapped[int] = mapped_column(primary_key=True)
    codigo_orden: Mapped[str] = mapped_column(String(20), unique=True)
    id_atencion: Mapped[int] = mapped_column(ForeignKey("atenciones.id_atencion"))
    id_servicio: Mapped[int] = mapped_column(ForeignKey("servicios_medicos.id_servicio"))
    indicaciones_clinicas: Mapped[str | None] = mapped_column(Text)
    estado: Mapped[str] = mapped_column(String(12), default="SOLICITADO", server_default="SOLICITADO")
    fecha_solicitud: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: tiempo.ahora(), server_default=func.current_timestamp()
    )

    resultado: Mapped["Resultado | None"] = relationship(back_populates="orden", uselist=False)


class Resultado(Base):
    __tablename__ = "resultados"
    __table_args__ = (
        CheckConstraint("length(hash_archivo) = 64", name="ck_resultados_hash"),
        CheckConstraint("fecha_resultado >= fecha_toma_muestra", name="chk_resultado_fechas"),
    )

    id_resultado: Mapped[int] = mapped_column(primary_key=True)
    id_orden: Mapped[int] = mapped_column(ForeignKey("ordenes_examen.id_orden"), unique=True)
    informe_diagnostico: Mapped[str] = mapped_column(Text)
    ruta_archivo_privado: Mapped[str] = mapped_column(String(500))
    hash_archivo: Mapped[str] = mapped_column(CHAR(64))
    fecha_toma_muestra: Mapped[datetime] = mapped_column(DateTime)
    fecha_resultado: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: tiempo.ahora(), server_default=func.current_timestamp()
    )
    id_validador: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"))

    orden: Mapped[OrdenExamen] = relationship(back_populates="resultado")
