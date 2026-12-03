import { useQuery } from "@tanstack/react-query";
import { Aviso, Cargando, EncabezadoPagina, Tarjeta } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { fechaHora } from "../../services/formato";
import { auditoria } from "../../services/recursos";
import { Tabla } from "../common/Tabla";

export default function Auditoria() {
  const datos = useQuery({ queryKey: ["auditoria"], queryFn: () => auditoria.listar({ limite: 100 }) });
  return (
    <>
      <EncabezadoPagina titulo="Auditoría" subtitulo="Bitácora inmutable de accesos y cambios" />
      <Tarjeta>
        {datos.isLoading ? (
          <Cargando />
        ) : !datos.data ? (
          <Aviso tono="peligro">{mensajeError(datos.error)}</Aviso>
        ) : (
          <Tabla columnas={["Fecha", "Usuario", "Acción", "Tabla", "Registro", "Motivo"]}>
            {datos.data.registros.map((r) => (
              <tr key={r.id_auditoria}>
                <td>{fechaHora(r.fecha_hora)}</td>
                <td>{r.username}</td>
                <td>{r.accion}</td>
                <td>{r.nombre_tabla}</td>
                <td>{r.id_registro_afectado}</td>
                <td>{r.motivo}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
    </>
  );
}
