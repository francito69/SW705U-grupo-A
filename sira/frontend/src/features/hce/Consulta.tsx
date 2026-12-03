import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useAvisos } from "../../components/Avisos";
import { AreaTexto, Aviso, Boton, Campo, EncabezadoPagina, Entrada, Selector, Tarjeta, TituloTarjeta } from "../../components/ui";
import { datosError, mensajeError } from "../../services/api";
import { atenciones, catalogos, laboratorio } from "../../services/recursos";
import type { FinalizarAtencion, TipoDiagnostico } from "../../services/tipos";

export interface Pendiente {
  idAtencion: number;
  idPaciente: number;
  paciente: string;
  alergias: string | null;
  alertas: string[];
  detalle: string;
}

const RECETA = { medicamento: "", presentacion: "", frecuencia: "", duracion: "" };

interface Diagnostico {
  codigo_cie10: string;
  descripcion: string;
  tipo: TipoDiagnostico;
}

export default function Consulta({ pendiente, onCerrar }: { pendiente: Pendiente; onCerrar: () => void }) {
  const avisos = useAvisos();
  const consultas = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [anamnesis, setAnamnesis] = useState("");
  const [indicaciones, setIndicaciones] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [diagnosticos, setDiagnosticos] = useState<Diagnostico[]>([]);
  const [recetas, setRecetas] = useState<(typeof RECETA)[]>([]);
  const [ordenes, setOrdenes] = useState<{ codigo_servicio: string; indicaciones_clinicas: string }[]>([]);
  const [alergia, setAlergia] = useState("");
  const [enviando, setEnviando] = useState(false);
  // La advertencia de alergia solo vale para la receta que se revisó.
  function cambiarRecetas(nuevas: (typeof RECETA)[]) {
    setRecetas(nuevas);
    setAlergia("");
  }
  const cie = useQuery({ queryKey: ["cie10", busqueda], queryFn: () => catalogos.cie10(busqueda), enabled: busqueda.length >= 2 });
  const examenes = useQuery({ queryKey: ["examenes"], queryFn: laboratorio.examenes });

  useEffect(() => {
    atenciones.iniciar(pendiente.idAtencion).catch((e) => avisos.error("No se pudo iniciar", mensajeError(e)));
  }, [pendiente.idAtencion, avisos]);

  function agregarDiagnostico(codigo: string, descripcion: string) {
    if (!diagnosticos.some((x) => x.codigo_cie10 === codigo)) {
      setDiagnosticos([...diagnosticos, { codigo_cie10: codigo, descripcion, tipo: diagnosticos.length ? "SECUNDARIO" : "PRINCIPAL" }]);
    }
    setBusqueda("");
  }

  async function finalizar(confirmar: boolean) {
    const cuerpo: FinalizarAtencion = {
      motivo_consulta: motivo,
      anamnesis: anamnesis || null,
      indicaciones: indicaciones || null,
      diagnosticos: diagnosticos.map(({ codigo_cie10, tipo }) => ({ codigo_cie10, tipo })),
      prescripciones: recetas,
      ordenes: ordenes.map((o) => ({ codigo_servicio: o.codigo_servicio, indicaciones_clinicas: o.indicaciones_clinicas || null })),
      confirmar_alergias: confirmar,
    };
    setEnviando(true);
    try {
      await atenciones.finalizar(pendiente.idAtencion, cuerpo);
      avisos.exito("Atención finalizada", ordenes.length ? "Las órdenes llegaron a laboratorio" : undefined);
      await consultas.invalidateQueries();
      onCerrar();
    } catch (e) {
      if (datosError(e).coincidencias) setAlergia(`${mensajeError(e)} (${String(datosError(e).alergias)})`);
      else avisos.error("No se pudo finalizar", mensajeError(e));
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-4">
      <EncabezadoPagina titulo={pendiente.paciente} subtitulo={pendiente.detalle}>
        <Boton variante="secundario" onClick={onCerrar}>
          Volver
        </Boton>
      </EncabezadoPagina>
      {pendiente.alergias && (
        <Aviso tono="peligro" titulo="Alergias">
          {pendiente.alergias}
        </Aviso>
      )}
      <Tarjeta className="space-y-3 p-5">
        <Campo etiqueta="Motivo de consulta" requerido>
          <AreaTexto value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </Campo>
        <Campo etiqueta="Anamnesis y examen">
          <AreaTexto value={anamnesis} onChange={(e) => setAnamnesis(e.target.value)} />
        </Campo>
        <Campo etiqueta="Indicaciones">
          <AreaTexto value={indicaciones} onChange={(e) => setIndicaciones(e.target.value)} />
        </Campo>
      </Tarjeta>
      <Tarjeta>
        <TituloTarjeta titulo="Diagnósticos CIE-10" />
        <div className="space-y-2 p-5">
          <Entrada placeholder="Buscar por código o descripción" aria-label="Buscar diagnóstico" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {busqueda.length >= 2 &&
              cie.data?.map((d) => (
                <Boton key={d.codigo} tamano="sm" variante="secundario" onClick={() => agregarDiagnostico(d.codigo, d.descripcion)}>
                  {d.codigo} {d.descripcion}
                </Boton>
              ))}
          </div>
          {diagnosticos.map((d, i) => (
            <div key={d.codigo_cie10} className="flex items-center gap-2 text-sm">
              <span className="flex-1">
                {d.codigo_cie10} · {d.descripcion}
              </span>
              <Selector
                aria-label="Tipo de diagnóstico"
                className="max-w-44"
                value={d.tipo}
                onChange={(e) => setDiagnosticos(diagnosticos.map((x, j) => (j === i ? { ...x, tipo: e.target.value as TipoDiagnostico } : x)))}
              >
                <option value="PRINCIPAL">Principal</option>
                <option value="SECUNDARIO">Secundario</option>
                <option value="PRESUNTIVO">Presuntivo</option>
              </Selector>
              <Boton tamano="sm" variante="fantasma" icono={Trash2} aria-label="Quitar" onClick={() => setDiagnosticos(diagnosticos.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      </Tarjeta>
      <Tarjeta>
        <TituloTarjeta
          titulo="Receta"
          extra={
            <Boton tamano="sm" icono={Plus} onClick={() => cambiarRecetas([...recetas, { ...RECETA }])}>
              Medicamento
            </Boton>
          }
        />
        <div className="space-y-2 p-5">
          {recetas.map((r, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              {(Object.keys(RECETA) as (keyof typeof RECETA)[]).map((k) => (
                <Entrada key={k} placeholder={k} aria-label={k} value={r[k]} onChange={(e) => cambiarRecetas(recetas.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
              ))}
              <Boton variante="fantasma" icono={Trash2} aria-label="Quitar" onClick={() => cambiarRecetas(recetas.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      </Tarjeta>
      <Tarjeta>
        <TituloTarjeta
          titulo="Órdenes de examen"
          extra={
            <Boton tamano="sm" icono={Plus} onClick={() => setOrdenes([...ordenes, { codigo_servicio: "", indicaciones_clinicas: "" }])}>
              Agregar examen
            </Boton>
          }
        />
        <div className="space-y-2 p-5">
          {ordenes.map((o, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Selector aria-label="Examen" value={o.codigo_servicio} onChange={(e) => setOrdenes(ordenes.map((x, j) => (j === i ? { ...x, codigo_servicio: e.target.value } : x)))}>
                <option value="">Seleccione el examen</option>
                {examenes.data?.map((x) => (
                  <option key={x.codigo_servicio} value={x.codigo_servicio}>
                    {x.nombre_servicio}
                  </option>
                ))}
              </Selector>
              <Entrada
                placeholder="Indicaciones clínicas"
                aria-label="Indicaciones clínicas"
                value={o.indicaciones_clinicas}
                onChange={(e) => setOrdenes(ordenes.map((x, j) => (j === i ? { ...x, indicaciones_clinicas: e.target.value } : x)))}
              />
              <Boton variante="fantasma" icono={Trash2} aria-label="Quitar" onClick={() => setOrdenes(ordenes.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      </Tarjeta>
      {alergia && (
        <Aviso tono="peligro" titulo="Posible alergia">
          {alergia}
          <div className="mt-2">
            <Boton variante="peligro" tamano="sm" onClick={() => finalizar(true)}>
              Confirmo la receta y finalizo
            </Boton>
          </div>
        </Aviso>
      )}
      <Boton className="w-full" cargando={enviando} onClick={() => finalizar(false)}>
        Finalizar atención
      </Boton>
    </div>
  );
}
