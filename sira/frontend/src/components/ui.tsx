import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { forwardRef } from "react";
import { iniciales } from "../services/formato";
import type { EstadoCita } from "../services/tipos";

export function cx(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(" ");
}

type Variante = "primario" | "secundario" | "fantasma" | "peligro" | "exito";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-sira-900 text-white hover:bg-sira-800 shadow-sm",
  secundario: "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50",
  fantasma: "text-slate-600 hover:bg-slate-100",
  peligro: "bg-white text-red-700 border border-red-300 hover:bg-red-50",
  exito: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
};

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  tamano?: "sm" | "md" | "lg";
  icono?: LucideIcon;
  cargando?: boolean;
}

export function Boton({ variante = "primario", tamano = "md", icono: Icono, cargando, className, children, disabled, ...resto }: BotonProps) {
  const tamanos = { sm: "h-8 px-3 text-xs gap-1.5", md: "h-10 px-4 text-sm gap-2", lg: "h-12 px-5 text-base gap-2" };
  return (
    <button
      type="button"
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTES[variante],
        tamanos[tamano],
        className,
      )}
      disabled={disabled || cargando}
      {...resto}
    >
      {cargando ? <LoaderCircle className="size-4 animate-spin" /> : Icono ? <Icono className="size-4" /> : null}
      {children}
    </button>
  );
}

export function Tarjeta({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>{children}</section>;
}

export function TituloTarjeta({ icono: Icono, titulo, extra, className }: { icono?: LucideIcon; titulo: ReactNode; extra?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5", className)}>
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800">
        {Icono && <Icono className="size-4.5 text-sira-700" />}
        {titulo}
      </h2>
      {extra}
    </div>
  );
}

type Tono = "neutro" | "exito" | "alerta" | "peligro" | "info" | "oscuro" | "violeta";

const TONOS: Record<Tono, string> = {
  neutro: "bg-slate-100 text-slate-700 ring-slate-200",
  exito: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  alerta: "bg-amber-50 text-amber-800 ring-amber-200",
  peligro: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-sira-50 text-sira-700 ring-sira-200",
  oscuro: "bg-sira-900 text-white ring-sira-900",
  violeta: "bg-violet-50 text-violet-700 ring-violet-200",
};

export function Insignia({ tono = "neutro", children, className }: { tono?: Tono; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset", TONOS[tono], className)}>
      {children}
    </span>
  );
}

const ESTADOS_CITA: Record<EstadoCita, { texto: string; tono: Tono }> = {
  CONFIRMADA: { texto: "Confirmada", tono: "info" },
  EN_ESPERA: { texto: "En espera", tono: "alerta" },
  ATENDIDA: { texto: "Atendida", tono: "exito" },
  CANCELADA: { texto: "Cancelada", tono: "peligro" },
  REPROGRAMADA: { texto: "Reprogramada", tono: "violeta" },
  NO_ASISTIO: { texto: "No asistió", tono: "neutro" },
};

export function EstadoCitaInsignia({ estado }: { estado: EstadoCita }) {
  const { texto, tono } = ESTADOS_CITA[estado];
  return <Insignia tono={tono}>{texto}</Insignia>;
}

export function Campo({ etiqueta, error, ayuda, children, className, requerido }: { etiqueta: string; error?: string; ayuda?: ReactNode; children: ReactNode; className?: string; requerido?: boolean }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {etiqueta}
        {requerido && <span className="text-red-600"> *</span>}
      </span>
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : ayuda ? <span className="mt-1 block text-xs text-slate-500">{ayuda}</span> : null}
    </label>
  );
}

const BASE_CONTROL =
  "w-full rounded-lg border bg-white px-3 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-sira-500 focus:outline-none focus:ring-2 focus:ring-sira-100 disabled:bg-slate-50 disabled:text-slate-500";

export const Entrada = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalido?: boolean }>(
  function Entrada({ className, invalido, ...resto }, ref) {
    return <input ref={ref} className={cx(BASE_CONTROL, "h-10", invalido ? "border-red-400" : "border-slate-300", className)} {...resto} />;
  },
);

export function Selector({ className, invalido, children, ...resto }: SelectHTMLAttributes<HTMLSelectElement> & { invalido?: boolean }) {
  return (
    <select className={cx(BASE_CONTROL, "h-10 pr-8", invalido ? "border-red-400" : "border-slate-300", className)} {...resto}>
      {children}
    </select>
  );
}

export function AreaTexto({ className, invalido, ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalido?: boolean }) {
  return <textarea className={cx(BASE_CONTROL, "min-h-24 py-2 leading-relaxed", invalido ? "border-red-400" : "border-slate-300", className)} {...resto} />;
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
      <LoaderCircle className="size-5 animate-spin text-sira-600" />
      {texto}
    </div>
  );
}

export function Vacio({ icono: Icono, titulo, texto, children }: { icono: LucideIcon; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400">
        <Icono className="size-6" />
      </div>
      <p className="font-semibold text-slate-700">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-slate-500">{texto}</p>}
      {children}
    </div>
  );
}

export function Aviso({ tono = "info", icono: Icono, titulo, children, className }: { tono?: "info" | "alerta" | "peligro" | "exito"; icono?: LucideIcon; titulo?: ReactNode; children?: ReactNode; className?: string }) {
  const estilos = {
    info: "border-sira-200 bg-sira-50 text-sira-900",
    alerta: "border-amber-200 bg-amber-50 text-amber-900",
    peligro: "border-red-200 bg-red-50 text-red-800",
    exito: "border-emerald-200 bg-emerald-50 text-emerald-900",
  };
  return (
    <div className={cx("flex gap-3 rounded-lg border px-4 py-3 text-sm", estilos[tono], className)} role={tono === "peligro" ? "alert" : undefined}>
      {Icono && <Icono className="mt-0.5 size-4.5 shrink-0" />}
      <div className="min-w-0">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={titulo ? "mt-0.5" : undefined}>{children}</div>}
      </div>
    </div>
  );
}

export function Avatar({ nombre, tamano = "md", tono = "oscuro" }: { nombre: string; tamano?: "sm" | "md" | "lg"; tono?: "oscuro" | "claro" }) {
  const tamanos = { sm: "size-8 text-xs", md: "size-11 text-sm", lg: "size-14 text-lg" };
  return (
    <div className={cx("grid shrink-0 place-items-center rounded-lg font-bold", tamanos[tamano], tono === "oscuro" ? "bg-sira-900 text-white" : "bg-sira-100 text-sira-800")}>
      {iniciales(nombre)}
    </div>
  );
}

export function EncabezadoPagina({ titulo, subtitulo, children }: { titulo: string; subtitulo?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Interruptor({ activo, onCambio, etiqueta }: { activo: boolean; onCambio: (valor: boolean) => void; etiqueta: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={() => onCambio(!activo)}
      className={cx("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors", activo ? "bg-emerald-500" : "bg-slate-300")}
    >
      <span className={cx("inline-block size-5 rounded-full bg-white shadow transition-transform", activo ? "translate-x-5.5" : "translate-x-0.5")} />
    </button>
  );
}
