from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, SmallInteger, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.core import tiempo
from backend.database import Base


class Factura(Base):
    __tablename__ = "facturas"
    __table_args__ = (
        CheckConstraint("estado IN ('EMITIDA', 'PAGADA', 'OBSERVADA', 'ANULADA')", name="ck_facturas_estado"),
        Index("idx_facturas_emision", "fecha_emision"),
    )

    id_factura: Mapped[int] = mapped_column(primary_key=True)
    numero_comprobante: Mapped[str] = mapped_column(String(25), unique=True)
    id_atencion: Mapped[int] = mapped_column(ForeignKey("atenciones.id_atencion"), unique=True)
    id_convenio: Mapped[int] = mapped_column(ForeignKey("convenios.id_convenio"))
    estado: Mapped[str] = mapped_column(String(10), default="EMITIDA", server_default="EMITIDA")
    creado_por: Mapped[int] = mapped_column(ForeignKey("usuarios.id_usuario"))
    fecha_emision: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: tiempo.ahora(), server_default=func.current_timestamp()
    )

    lineas: Mapped[list["FacturaDetalle"]] = relationship(order_by="FacturaDetalle.id_detalle", lazy="selectin")


class FacturaDetalle(Base):
    __tablename__ = "factura_detalle"
    __table_args__ = (
        CheckConstraint("cantidad > 0", name="ck_detalle_cantidad"),
        CheckConstraint("precio_unitario >= 0 AND monto_cubierto >= 0 AND copago >= 0", name="ck_detalle_positivos"),
        CheckConstraint(
            "round(precio_unitario * cantidad, 2) = round(monto_cubierto + copago, 2)", name="chk_detalle_montos"
        ),
        Index("idx_detalle_factura", "id_factura"),
    )

    id_detalle: Mapped[int] = mapped_column(primary_key=True)
    id_factura: Mapped[int] = mapped_column(ForeignKey("facturas.id_factura"))
    id_servicio: Mapped[int] = mapped_column(ForeignKey("servicios_medicos.id_servicio"))
    id_orden: Mapped[int | None] = mapped_column(ForeignKey("ordenes_examen.id_orden"), unique=True)
    cantidad: Mapped[int] = mapped_column(SmallInteger, default=1, server_default="1")
    precio_unitario: Mapped[float] = mapped_column(Numeric(10, 2, asdecimal=False))
    monto_cubierto: Mapped[float] = mapped_column(Numeric(10, 2, asdecimal=False))
    copago: Mapped[float] = mapped_column(Numeric(10, 2, asdecimal=False))
