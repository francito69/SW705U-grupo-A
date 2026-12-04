import { useQuery } from "@tanstack/react-query";
import { Aviso, Boton, Cargando, EncabezadoPagina, Tarjeta } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { fechaHoraExacta } from "../../services/formato";
import { auditoria } from "../../services/recursos";
import { Tabla } from "../common/Tabla";

export default function Auditoria() {
  const datos = useQuery({ queryKey: ["auditoria"], queryFn: () => auditoria.listar({ limite: 100 }) });
  return (
    <>
      <EncabezadoPagina titulo="Bitácora de auditoría" subtitulo="Quién consultó o modificó información y cuándo">
        <Boton variante="secundario" cargando={datos.isFetching} onClick={() => datos.refetch()}>
          Actualizar
        </Boton>
      </EncabezadoPagina>
      <Tarjeta>
        {datos.isLoading ? (
          <Cargando />
        ) : !datos.data ? (
          <Aviso tono="peligro">{mensajeError(datos.error)}</Aviso>
        ) : (
          <Tabla columnas={["Fecha y hora", "Usuario", "Rol", "Acción", "Tabla", "Registro", "IP", "Motivo"]}>
            {datos.data.registros.map((r) => (
              <tr key={r.id_auditoria}>
                <td className="whitespace-nowrap">{fechaHoraExacta(r.fecha_hora)}</td>
                <td>{r.username}</td>
                <td>{r.rol}</td>
                <td>{r.accion}</td>
                <td>{r.nombre_tabla}</td>
                <td>{r.id_registro_afectado}</td>
                <td>{r.direccion_ip}</td>
                <td className="text-xs">{r.motivo}</td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
    </>
  );
}
