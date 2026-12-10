import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

interface FiltroMultipleProps {
  etiqueta: string;
  todas: string;
  opciones: { id: number; nombre: string }[];
  elegidas: number[];
  onCambio: (ids: number[]) => void;
}

export function FiltroMultiple({ etiqueta, todas, opciones, elegidas, onCambio }: FiltroMultipleProps) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const resumen =
    elegidas.length === 0
      ? todas
      : elegidas.length === 1
        ? (opciones.find((o) => o.id === elegidas[0])?.nombre ?? "1 elegida")
        : `${elegidas.length} de ${opciones.length}`;
  const alternar = (opcion: number) =>
    onCambio(elegidas.includes(opcion) ? elegidas.filter((e) => e !== opcion) : [...elegidas, opcion].sort((a, b) => a - b));

  return (
    <div
      className="relative"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAbierto(false)}
      onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}
    >
      <span id={id} className="mb-1 block text-xs text-slate-600">
        {etiqueta}
      </span>
      <button
        type="button"
        aria-expanded={abierto}
        aria-labelledby={`${id} ${id}-valor`}
        onClick={() => setAbierto(!abierto)}
        className="flex h-10 w-52 items-center justify-between gap-2 border border-slate-800 bg-white px-3 text-sm text-slate-900"
      >
        <span id={`${id}-valor`} className="truncate">
          {resumen}
        </span>
        <ChevronDown className="size-4 shrink-0" />
      </button>
      {abierto && (
        // tabIndex mantiene el foco dentro del panel al hacer clic en una etiqueta.
        <div tabIndex={-1} role="group" aria-labelledby={id} className="absolute left-0 top-full z-20 mt-1 max-h-72 w-60 overflow-y-auto border border-slate-800 bg-white py-1 shadow-md outline-none">
          <button
            type="button"
            disabled={elegidas.length === 0}
            onClick={() => onCambio([])}
            className="w-full border-b border-slate-200 px-3 py-2 text-left text-sm font-semibold text-sira-900 hover:bg-slate-100 disabled:text-slate-400"
          >
            {todas}
          </button>
          {opciones.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-slate-800 hover:bg-slate-100">
              <input type="checkbox" className="size-4 accent-sira-900" checked={elegidas.includes(o.id)} onChange={() => alternar(o.id)} />
              {o.nombre}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
