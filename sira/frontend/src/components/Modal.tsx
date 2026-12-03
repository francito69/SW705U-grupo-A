import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./ui";

interface ModalProps {
  abierto: boolean;
  titulo: ReactNode;
  descripcion?: ReactNode;
  onCerrar: () => void;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: "md" | "lg" | "xl" | "2xl";
}

export function Modal({ abierto, titulo, descripcion, onCerrar, children, pie, ancho = "lg" }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;

  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement as HTMLElement | null;
    const enfocable = panel.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-cerrar])");
    enfocable?.focus();
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") cerrar.current();
    };
    document.addEventListener("keydown", alPresionar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", alPresionar);
      document.body.style.overflow = "";
      previo?.focus();
    };
  }, [abierto]);

  if (!abierto) return null;
  const anchos = { md: "max-w-md", lg: "max-w-lg", xl: "max-w-2xl", "2xl": "max-w-4xl" };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div ref={panel} role="dialog" aria-modal="true" className={cx("flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl", anchos[ancho])}>
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
            {descripcion && <p className="mt-0.5 text-sm text-slate-500">{descripcion}</p>}
          </div>
          <button type="button" data-cerrar onClick={onCerrar} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Cerrar">
            <X className="size-5" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {pie && <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">{pie}</footer>}
      </div>
    </div>
  );
}
