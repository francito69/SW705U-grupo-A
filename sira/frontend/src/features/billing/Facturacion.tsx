import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { useState } from "react";
import { Modal } from "../../components/Modal";
import { Aviso, Boton, Cargando, EncabezadoPagina, Tarjeta, TituloTarjeta, Vacio } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { fechaHora, soles } from "../../services/formato";
import { facturacion } from "../../services/recursos";
import type { PendienteFacturar } from "../../services/tipos";
import { useSesion } from "../auth/sesion";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

export default function Facturacion() {
  const { usuario } = useSesion();
  const [elegida, setElegida] = useState<PendienteFacturar | null>(null);
  const pendientes = useQuery({ queryKey: ["facturacion", "pendientes"], queryFn: facturacion.pendientes });
  const comprobantes = useQuery({ queryKey: ["facturacion", "comprobantes"], queryFn: facturacion.comprobantes });
  const cuentas = useQuery({ queryKey: ["facturacion", "cuentas"], queryFn: facturacion.cuentas });
  return (
    <div className="space-y-4">
      <EncabezadoPagina titulo="Facturación" subtitulo="Liquidación por convenio y cuentas por cobrar" />
      <Tarjeta>
        <TituloTarjeta icono={Receipt} titulo="Atenciones por liquidar" />
        {pendientes.isLoading ? (
          <Cargando />
        ) : !pendientes.data?.length ? (
          <Vacio icono={Receipt} titulo="No hay atenciones pendientes" />
        ) : (
          <Tabla columnas={["Fecha", "Paciente", "Médico", "Convenio", ""]}>
            {pendientes.data.map((p) => (
              <tr key={p.id_atencion}>
                <td>{fechaHora(p.fecha)}</td>
                <td>
                  {p.paciente}
                  <span className="block text-xs text-slate-500">{p.documento}</span>
                </td>
                <td>{p.medico}</td>
                <td>{p.convenio}</td>
                <td>
                  {usuario?.rol === "CAJA" && (
                    <Boton tamano="sm" onClick={() => setElegida(p)}>
                      Liquidar
                    </Boton>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      <Tarjeta>
        <TituloTarjeta titulo="Cuentas por cobrar a aseguradoras" />
        {!cuentas.data?.length ? (
          <p className="p-5 text-sm text-slate-500">Sin saldos pendientes.</p>
        ) : (
          <Tabla columnas={["Convenio", "Comprobantes", "Monto por cobrar"]}>
            {cuentas.data.map((c) => (
              <tr key={c.id_convenio}>
                <td>{c.convenio}</td>
                <td>{c.comprobantes}</td>
                <td className="font-semibold">{soles(c.monto_por_cobrar)}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      <Tarjeta>
        <TituloTarjeta titulo="Comprobantes emitidos" />
        {!comprobantes.data?.length ? (
          <p className="p-5 text-sm text-slate-500">Todavía no hay comprobantes.</p>
        ) : (
          <Tabla columnas={["Número", "Emisión", "Paciente", "Convenio", "Total", "Aseguradora", "Copago"]}>
            {comprobantes.data.map((c) => (
              <tr key={c.id_factura}>
                <td>{c.numero_comprobante}</td>
                <td>{fechaHora(c.fecha_emision)}</td>
                <td>{c.paciente}</td>
                <td>{c.convenio}</td>
                <td>{soles(c.monto_total)}</td>
                <td>{soles(c.monto_cubierto)}</td>
                <td className="font-semibold">{soles(c.copago)}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {elegida && <Liquidar atencion={elegida} onCerrar={() => setElegida(null)} />}
    </div>
  );
}

function Liquidar({ atencion, onCerrar }: { atencion: PendienteFacturar; onCerrar: () => void }) {
  const calculo = useQuery({ queryKey: ["facturacion", "liquidacion", atencion.id_atencion], queryFn: () => facturacion.liquidacion(atencion.id_atencion) });
  const emitir = useAccion(() => facturacion.emitir(atencion.id_atencion), "Comprobante emitido", onCerrar);
  const datos = calculo.data;
  return (
    <Modal abierto titulo="Liquidación" descripcion={`${atencion.paciente} · ${atencion.convenio}`} onCerrar={onCerrar} ancho="2xl">
      {calculo.isLoading ? (
        <Cargando />
      ) : !datos ? (
        <Aviso tono="peligro">{mensajeError(calculo.error)}</Aviso>
      ) : (
        <div className="space-y-3">
          <Tabla columnas={["Servicio", "Precio", "Cubre el convenio", "Copago"]}>
            {datos.lineas.map((linea, i) => (
              <tr key={i}>
                <td>
                  {linea.servicio}
                  {!linea.tarifario_vigente && <span className="block text-xs text-amber-700">Sin tarifario vigente: precio particular</span>}
                </td>
                <td>{soles(linea.precio_unitario)}</td>
                <td>{soles(linea.monto_cubierto)}</td>
                <td>{soles(linea.copago)}</td>
              </tr>
            ))}
          </Tabla>
          <p className="text-sm text-slate-600">
            Total {soles(datos.monto_total)} · Por cobrar a la aseguradora {soles(datos.monto_cubierto)}
          </p>
          <p className="text-2xl font-bold text-sira-900">Copago del paciente: {soles(datos.copago)}</p>
          <Boton className="w-full" cargando={emitir.isPending} onClick={() => emitir.mutate(undefined)}>
            Emitir comprobante
          </Boton>
        </div>
      )}
    </Modal>
  );
}
