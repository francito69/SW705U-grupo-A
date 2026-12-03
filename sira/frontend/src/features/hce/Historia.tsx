import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useParams } from "react-router-dom";
import { useAvisos } from "../../components/Avisos";
import { Aviso, Boton, Cargando, EncabezadoPagina, Insignia, Tarjeta, TituloTarjeta } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { fechaHora } from "../../services/formato";
import { laboratorio, pacientes } from "../../services/recursos";
import type { Atencion } from "../../services/tipos";

function estadoAtencion(a: Atencion) {
  if (a.anulado) return <Insignia tono="peligro">Anulada</Insignia>;
  return a.estado === "FINALIZADA" ? <Insignia tono="exito">Finalizada</Insignia> : <Insignia tono="alerta">En curso</Insignia>;
}

export default function Historia() {
  const id = Number(useParams().id);
  const avisos = useAvisos();
  const hce = useQuery({ queryKey: ["hce", id], queryFn: () => pacientes.hce(id, 50) });
  if (hce.isLoading) return <Cargando />;
  if (!hce.data) return <Aviso tono="peligro">{mensajeError(hce.error)}</Aviso>;
  const { paciente, atenciones } = hce.data;
  const descargar = (idOrden: number, codigo: string) => laboratorio.descargar(idOrden, codigo).catch((e) => avisos.error("No se pudo descargar", mensajeError(e)));
  return (
    <div className="space-y-4">
      <EncabezadoPagina titulo={paciente.nombre_completo} subtitulo={`${paciente.numero_documento} · ${paciente.edad} años · ${paciente.convenio?.nombre_institucion ?? ""}`} />
      {paciente.alergias && (
        <Aviso tono="peligro" titulo="Alergias">
          {paciente.alergias}
        </Aviso>
      )}
      {paciente.antecedentes_medicos && <Aviso titulo="Antecedentes">{paciente.antecedentes_medicos}</Aviso>}
      {atenciones.map((a) => (
        <Tarjeta key={a.id_atencion}>
          <TituloTarjeta titulo={fechaHora(a.fecha)} extra={estadoAtencion(a)} />
          <div className="space-y-1.5 p-5 text-sm">
            <p className="text-slate-500">
              {a.medico?.nombre_completo} · {a.medico?.especialidad}
            </p>
            {a.motivo_consulta && (
              <p>
                <strong>Motivo:</strong> {a.motivo_consulta}
              </p>
            )}
            {a.triaje && (
              <p>
                <strong>Triaje:</strong> PA {a.triaje.presion_sistolica}/{a.triaje.presion_diastolica}, T {a.triaje.temperatura} °C, FC {a.triaje.frecuencia_cardiaca}, IMC {a.triaje.imc}
              </p>
            )}
            {a.diagnosticos.map((d) => (
              <p key={d.codigo}>
                <strong>{d.codigo}</strong> {d.descripcion}
              </p>
            ))}
            {a.prescripciones.map((r) => (
              <p key={r.id_prescripcion}>
                ℞ {r.medicamento} {r.presentacion}, {r.frecuencia}, {r.duracion}
              </p>
            ))}
            {a.ordenes.map((o) => (
              <div key={o.id_orden} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
                <span>
                  <strong>{o.codigo_orden}</strong> {o.examen}
                </span>
                <Insignia tono={o.estado === "COMPLETADO" ? "exito" : "alerta"}>{o.estado.replace("_", " ")}</Insignia>
                {o.informe_diagnostico && (
                  <>
                    <span className="w-full">{o.informe_diagnostico}</span>
                    <Boton tamano="sm" variante="secundario" icono={Download} onClick={() => descargar(o.id_orden, o.codigo_orden)}>
                      Archivo
                    </Boton>
                  </>
                )}
              </div>
            ))}
          </div>
        </Tarjeta>
      ))}
    </div>
  );
}
