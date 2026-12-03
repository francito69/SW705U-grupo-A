import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Aviso, Boton, Cargando, EncabezadoPagina, Tarjeta } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { fechaHora } from "../../services/formato";
import { notificaciones } from "../../services/recursos";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

export default function Notificaciones() {
  const datos = useQuery({ queryKey: ["notificaciones"], queryFn: () => notificaciones.bandeja() });
  const procesar = useAccion(notificaciones.procesar, "Pendientes procesados");
  return (
    <>
      <EncabezadoPagina titulo="Notificaciones" subtitulo="Cola de envío (pasarela simulada)">
        <Boton icono={Send} cargando={procesar.isPending} onClick={() => procesar.mutate(undefined)}>
          Procesar pendientes
        </Boton>
      </EncabezadoPagina>
      <Tarjeta>
        {datos.isLoading ? (
          <Cargando />
        ) : !datos.data ? (
          <Aviso tono="peligro">{mensajeError(datos.error)}</Aviso>
        ) : (
          <Tabla columnas={["Programado", "Evento", "Canal", "Destino", "Estado", "Mensaje"]}>
            {datos.data.notificaciones.map((n) => (
              <tr key={n.id_notificacion}>
                <td>{fechaHora(n.programado_para)}</td>
                <td>{n.tipo_evento}</td>
                <td>{n.canal}</td>
                <td>{n.destinatario}</td>
                <td>{n.estado}</td>
                <td>{n.mensaje}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
    </>
  );
}
