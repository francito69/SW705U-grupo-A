import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Boton, Campo, Entrada } from "../../components/ui";
import { TIPO_DOCUMENTO } from "../../services/formato";
import { pacientes } from "../../services/recursos";
import type { Paciente } from "../../services/tipos";

const documento = (p: Paciente) => `${TIPO_DOCUMENTO[p.tipo_documento]} ${p.numero_documento}`;

export function SelectorPaciente({ elegido, onElegir }: { elegido: Paciente | null; onElegir: (p: Paciente | null) => void }) {
  const [q, setQ] = useState("");
  const texto = q.trim();
  const buscando = texto.length >= 3;
  const encontrados = useQuery({
    queryKey: ["pacientes", "selector", texto],
    queryFn: () => pacientes.buscar({ q: texto, limite: 8 }),
    enabled: buscando,
  });

  if (elegido) {
    return (
      <div>
        <span className="mb-1 block text-xs text-slate-600">Paciente</span>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-sira-200 bg-sira-50 px-3 py-2 text-sm">
          <span>
            <strong>{elegido.nombre_completo}</strong> · {documento(elegido)}
          </span>
          <Boton tamano="sm" variante="secundario" onClick={() => onElegir(null)}>
            Cambiar
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Campo etiqueta="Paciente" requerido ayuda="Escriba al menos 3 caracteres del documento o del nombre">
        <Entrada value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar paciente" autoComplete="off" />
      </Campo>
      {buscando && encontrados.data && (
        <ul className="mt-1 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          {encontrados.data.map((p) => (
            <li key={p.id_paciente}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-sira-50"
                onClick={() => {
                  onElegir(p);
                  setQ("");
                }}
              >
                <strong>{p.nombre_completo}</strong> · {documento(p)}
              </button>
            </li>
          ))}
          {!encontrados.data.length && <li className="px-3 py-2 text-sm text-slate-500">Sin coincidencias</li>}
        </ul>
      )}
    </div>
  );
}
