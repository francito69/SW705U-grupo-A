import { CircleCheck, CircleX, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

type Tipo = "exito" | "error" | "info";

interface Mensaje {
  id: number;
  tipo: Tipo;
  titulo: string;
  texto?: string;
}

interface ContextoAvisos {
  exito: (titulo: string, texto?: string) => void;
  error: (titulo: string, texto?: string) => void;
  info: (titulo: string, texto?: string) => void;
}

const Contexto = createContext<ContextoAvisos | null>(null);

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const siguiente = useRef(1);

  const quitar = useCallback((id: number) => setMensajes((lista) => lista.filter((m) => m.id !== id)), []);

  const mostrar = useCallback(
    (tipo: Tipo, titulo: string, texto?: string) => {
      const id = siguiente.current++;
      setMensajes((lista) => [...lista.slice(-3), { id, tipo, titulo, texto }]);
      window.setTimeout(() => quitar(id), tipo === "error" ? 7000 : 4500);
    },
    [quitar],
  );

  const valor = useMemo<ContextoAvisos>(
    () => ({
      exito: (t, x) => mostrar("exito", t, x),
      error: (t, x) => mostrar("error", t, x),
      info: (t, x) => mostrar("info", t, x),
    }),
    [mostrar],
  );

  const iconos = { exito: CircleCheck, error: CircleX, info: Info };
  const estilos = { exito: "border-emerald-200 text-emerald-700", error: "border-red-200 text-red-700", info: "border-sira-200 text-sira-700" };

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className="no-imprimir pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {mensajes.map((m) => {
          const Icono = iconos[m.tipo];
          return (
            <div key={m.id} role="status" className={cx("pointer-events-auto flex gap-3 rounded-xl border bg-white p-3.5 shadow-lg", estilos[m.tipo])}>
              <Icono className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{m.titulo}</p>
                {m.texto && <p className="mt-0.5 text-sm text-slate-600">{m.texto}</p>}
              </div>
              <button type="button" onClick={() => quitar(m.id)} className="h-fit rounded p-0.5 text-slate-400 hover:text-slate-600" aria-label="Cerrar aviso">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Contexto.Provider>
  );
}

export function useAvisos(): ContextoAvisos {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useAvisos debe usarse dentro de ProveedorAvisos");
  return contexto;
}
