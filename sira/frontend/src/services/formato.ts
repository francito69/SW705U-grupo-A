// Fechas de la API: "2026-11-12T09:00:00" (hora de Lima, sin zona) o "2026-11-12".

const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function aFecha(valor: string): Date {
  const solo = FECHA_ISO.exec(valor);
  if (solo) return new Date(Number(solo[1]), Number(solo[2]) - 1, Number(solo[3]));
  return new Date(valor);
}

const dos = (n: number) => String(n).padStart(2, "0");

export function fechaISO(fecha: Date): string {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function hoyISO(): string {
  return fechaISO(new Date());
}

export function sumarDias(fecha: string, dias: number): string {
  const base = aFecha(fecha);
  base.setDate(base.getDate() + dias);
  return fechaISO(base);
}

export function esDomingo(fecha: string): boolean {
  return aFecha(fecha).getDay() === 0;
}

export function hora(valor: string | null | undefined): string {
  if (!valor) return "—";
  const fecha = aFecha(valor);
  return `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

export function fechaCorta(valor: string | null | undefined): string {
  if (!valor) return "—";
  return aFecha(valor).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fechaHora(valor: string | null | undefined): string {
  if (!valor) return "—";
  return `${fechaCorta(valor)} · ${hora(valor)}`;
}

export function fechaLarga(valor: string): string {
  const texto = aFecha(valor).toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function minutosDesde(valor: string | null | undefined): number | null {
  if (!valor) return null;
  return Math.max(0, Math.round((Date.now() - aFecha(valor).getTime()) / 60000));
}

export function soles(monto: number): string {
  return `S/ ${monto.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function cantidad(numero: number, singular: string, plural: string): string {
  return `${numero.toLocaleString("es-PE")} ${numero === 1 ? singular : plural}`;
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes[partes.length > 2 ? partes.length - 2 : partes.length - 1]?.[0] ?? "")).toUpperCase();
}

export function apellidosPrimero(p: { nombres: string; apellido_paterno: string; apellido_materno: string }): string {
  return `${p.apellido_paterno} ${p.apellido_materno}, ${p.nombres}`;
}

export const ETIQUETA_ROL: Record<string, string> = {
  ADMISION: "Admisión",
  MEDICO: "Médico",
  ENFERMERA: "Enfermería",
  LABORATORIO: "Laboratorio",
  CAJA: "Caja",
  GERENCIA: "Gerencia",
  ADMINISTRADOR: "Administrador",
};

export const TIPO_DOCUMENTO: Record<string, string> = { DNI: "DNI", CE: "C.E.", PASAPORTE: "Pasaporte" };

export function fechaHoraExacta(valor: string): string {
  const fecha = aFecha(valor);
  return `${fechaCorta(valor)} ${hora(valor)}:${dos(fecha.getSeconds())}`;
}
