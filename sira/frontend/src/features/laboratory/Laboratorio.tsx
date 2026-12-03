import { useQuery } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAvisos } from "../../components/Avisos";
import { Modal } from "../../components/Modal";
import { AreaTexto, Boton, Campo, Cargando, EncabezadoPagina, Entrada, Insignia, Selector, Tarjeta, Vacio } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { fechaHora } from "../../services/formato";
import { laboratorio } from "../../services/recursos";
import type { EstadoOrden, Orden } from "../../services/tipos";
import { useSesion } from "../auth/sesion";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

const TONOS = { SOLICITADO: "alerta", EN_PROCESO: "info", COMPLETADO: "exito", ANULADO: "neutro" } as const;

export default function Laboratorio() {
  const { usuario } = useSesion();
  const avisos = useAvisos();
  const [estado, setEstado] = useState<EstadoOrden | "">("");
  const [cargando, setCargando] = useState<Orden | null>(null);
  const lista = useQuery({ queryKey: ["ordenes", estado], queryFn: () => laboratorio.ordenes(estado || undefined), refetchInterval: 15000 });
  const tomar = useAccion(laboratorio.tomarMuestra, "Orden en proceso");
  const esAnalista = usuario?.rol === "LABORATORIO";
  const descargar = (o: Orden) => laboratorio.descargar(o.id_orden, o.codigo_orden).catch((e) => avisos.error("No se pudo descargar", mensajeError(e)));
  return (
    <>
      <EncabezadoPagina titulo="Laboratorio e imágenes" subtitulo={esAnalista ? "Bandeja de órdenes" : "Mis órdenes de examen"}>
        <Selector aria-label="Estado" value={estado} onChange={(e) => setEstado(e.target.value as EstadoOrden | "")}>
          <option value="">Todos los estados</option>
          <option value="SOLICITADO">Solicitado</option>
          <option value="EN_PROCESO">En proceso</option>
          <option value="COMPLETADO">Completado</option>
        </Selector>
      </EncabezadoPagina>
      <Tarjeta>
        {lista.isLoading ? (
          <Cargando />
        ) : !lista.data?.length ? (
          <Vacio icono={FlaskConical} titulo="No hay órdenes" />
        ) : (
          <Tabla columnas={["Orden", "Paciente", "Examen", "Solicitado", "Estado", "Acciones"]}>
            {lista.data.map((o) => (
              <tr key={o.id_orden}>
                <td>{o.codigo_orden}</td>
                <td>
                  {o.paciente}
                  <span className="block text-xs text-slate-500">{o.medico}</span>
                </td>
                <td>
                  {o.examen}
                  {o.indicaciones_clinicas && <span className="block text-xs text-slate-500">{o.indicaciones_clinicas}</span>}
                </td>
                <td>{fechaHora(o.fecha_solicitud)}</td>
                <td>
                  <Insignia tono={TONOS[o.estado]}>{o.estado.replace("_", " ")}</Insignia>
                  {o.resultado && (
                    <span className={o.resultado.dentro_de_plazo ? "block text-xs text-emerald-700" : "block text-xs text-red-700"}>
                      {o.resultado.horas_respuesta} h desde la muestra
                    </span>
                  )}
                </td>
                <td>
                  {esAnalista && o.estado === "SOLICITADO" && (
                    <Boton tamano="sm" onClick={() => tomar.mutate(o.id_orden)}>
                      Tomar muestra
                    </Boton>
                  )}
                  {esAnalista && o.estado === "EN_PROCESO" && (
                    <Boton tamano="sm" variante="exito" onClick={() => setCargando(o)}>
                      Cargar resultado
                    </Boton>
                  )}
                  {o.estado === "COMPLETADO" && (
                    <Boton tamano="sm" variante="secundario" onClick={() => descargar(o)}>
                      Descargar
                    </Boton>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {cargando && <Resultado orden={cargando} onCerrar={() => setCargando(null)} />}
    </>
  );
}

function Resultado({ orden, onCerrar }: { orden: Orden; onCerrar: () => void }) {
  const guardar = useAccion((cuerpo: FormData) => laboratorio.resultado(orden.id_orden, cuerpo), "Resultado registrado y médico avisado", onCerrar);
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    guardar.mutate(new FormData(e.currentTarget));
  };
  return (
    <Modal abierto titulo="Cargar resultado" descripcion={`${orden.codigo_orden} · ${orden.examen} · ${orden.paciente}`} onCerrar={onCerrar}>
      <form onSubmit={enviar} className="space-y-3">
        <Campo etiqueta="Fecha y hora de la toma de muestra" requerido>
          <Entrada type="datetime-local" name="fecha_toma_muestra" required />
        </Campo>
        <Campo etiqueta="Informe" requerido>
          <AreaTexto name="informe_diagnostico" minLength={10} required />
        </Campo>
        <Campo etiqueta="Archivo PDF o JPG (máx. 5 MB)" requerido>
          <Entrada type="file" name="archivo" accept=".pdf,.jpg,.jpeg" required className="py-2" />
        </Campo>
        <Boton type="submit" className="w-full" cargando={guardar.isPending}>
          Guardar resultado
        </Boton>
      </form>
    </Modal>
  );
}
