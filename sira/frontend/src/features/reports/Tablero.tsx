import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Entrada, Tarjeta, cx } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { cantidad, fechaCorta, hora, hoyISO, soles, sumarDias } from "../../services/formato";
import { catalogos, reportes, type FiltroTablero } from "../../services/recursos";
import type { TableroGerencial } from "../../services/tipos";
import { FiltroMultiple } from "./FiltroMultiple";
import { Grafico, Indicador } from "./Grafico";

const PERIODOS = [7, 30, 90];
const SERIE = [{ nombre: "Valor", color: "var(--color-serie-1)" }];
const SERIES_INGRESO = [
  { nombre: "Por cobrar al convenio", color: "var(--color-serie-1)" },
  { nombre: "Copago del paciente", color: "var(--color-serie-2)" },
];

const ultimosDias = (dias: number) => ({ desde: sumarDias(hoyISO(), 1 - dias), hasta: hoyISO() });
const porcentaje = (valor: number | null) => (valor === null ? "—" : `${valor.toFixed(1)} %`);
const minutos = (valor: number | null) => (valor === null ? "—" : `${valor.toFixed(1)} min`);

export default function Tablero() {
  const [filtro, setFiltro] = useState<FiltroTablero>({ ...ultimosDias(30), especialidades: [], convenios: [] });
  const especialidades = useQuery({ queryKey: ["especialidades"], queryFn: catalogos.especialidades, staleTime: Infinity });
  const convenios = useQuery({ queryKey: ["convenios"], queryFn: catalogos.convenios, staleTime: Infinity });
  const completo = Boolean(filtro.desde && filtro.hasta);
  const invertido = completo && filtro.desde > filtro.hasta;
  const tablero = useQuery({
    queryKey: ["reportes", "indicadores", filtro],
    queryFn: () => reportes.indicadores(filtro),
    enabled: completo && !invertido,
    placeholderData: keepPreviousData,
  });
  const cambiar = (cambio: Partial<FiltroTablero>) => setFiltro((actual) => ({ ...actual, ...cambio }));

  return (
    <div className="space-y-4">
      <EncabezadoPagina titulo="Tablero gerencial" subtitulo="Ocupación, espera, inasistencia e ingresos de la sede">
        <Boton variante="secundario" cargando={tablero.isFetching} onClick={() => tablero.refetch()} disabled={!completo || invertido}>
          Actualizar
        </Boton>
      </EncabezadoPagina>
      <Tarjeta className="flex flex-wrap items-end gap-3 px-5 py-4">
        <div className="flex" role="group" aria-label="Periodo">
          {PERIODOS.map((dias) => {
            const rango = ultimosDias(dias);
            const activo = rango.desde === filtro.desde && rango.hasta === filtro.hasta;
            return (
              <button
                key={dias}
                type="button"
                aria-pressed={activo}
                onClick={() => cambiar(rango)}
                className={cx("-ml-px h-10 border border-slate-800 px-3 text-sm first:ml-0", activo ? "bg-sira-900 font-semibold text-white" : "bg-white text-slate-800 hover:bg-slate-100")}
              >
                {dias} días
              </button>
            );
          })}
        </div>
        <Campo etiqueta="Desde">
          <Entrada type="date" value={filtro.desde} max={filtro.hasta || undefined} invalido={invertido} onChange={(e) => cambiar({ desde: e.target.value })} />
        </Campo>
        <Campo etiqueta="Hasta">
          <Entrada type="date" value={filtro.hasta} min={filtro.desde || undefined} invalido={invertido} onChange={(e) => cambiar({ hasta: e.target.value })} />
        </Campo>
        <FiltroMultiple
          etiqueta="Especialidades"
          todas="Todas"
          opciones={(especialidades.data ?? []).map((e) => ({ id: e.id_especialidad, nombre: e.nombre }))}
          elegidas={filtro.especialidades}
          onCambio={(ids) => cambiar({ especialidades: ids })}
        />
        <FiltroMultiple
          etiqueta="Convenios"
          todas="Todos"
          opciones={(convenios.data ?? []).map((c) => ({ id: c.id_convenio, nombre: c.nombre_institucion }))}
          elegidas={filtro.convenios}
          onCambio={(ids) => cambiar({ convenios: ids })}
        />
      </Tarjeta>
      {!completo || invertido ? (
        <Aviso tono="alerta">{invertido ? "La fecha inicial no puede ser posterior a la fecha final." : "Elija la fecha inicial y la fecha final."}</Aviso>
      ) : tablero.isError ? (
        <Aviso tono="peligro">{mensajeError(tablero.error)}</Aviso>
      ) : !tablero.data ? (
        <Cargando />
      ) : (
        <div className={cx("space-y-4 transition-opacity", tablero.isPlaceholderData && "opacity-60")} aria-busy={tablero.isFetching}>
          <Contenido datos={tablero.data} />
        </div>
      )}
    </div>
  );
}

function Contenido({ datos }: { datos: TableroGerencial }) {
  const { resumen, ocupacion, especialidades, ingresos, filtros } = datos;
  const ocupados = ocupacion.reduce((total, o) => total + o.bloques_ocupados, 0);
  const disponibles = ocupacion.reduce((total, o) => total + o.bloques_disponibles, 0);
  const medidas = especialidades.reduce((total, e) => total + e.atenciones_con_espera, 0);
  const { ATENDIDA, EN_ESPERA, NO_ASISTIO } = resumen.citas_por_estado;
  const conEspera = especialidades.filter((e) => e.espera_promedio_minutos !== null).sort((a, b) => b.espera_promedio_minutos! - a.espera_promedio_minutos!);
  const conAsistencia = especialidades.filter((e) => e.inasistencia_porcentaje !== null).sort((a, b) => b.inasistencia_porcentaje! - a.inasistencia_porcentaje!);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador nombre="Ocupación de consultorios" valor={porcentaje(resumen.ocupacion_porcentaje)} nota={`${ocupados.toLocaleString("es-PE")} de ${cantidad(disponibles, "bloque", "bloques")} de 30 min`} />
        <Indicador nombre="Espera promedio" valor={minutos(resumen.espera_promedio_minutos)} nota={cantidad(medidas, "atención medida", "atenciones medidas")} />
        <Indicador nombre="Inasistencia" valor={porcentaje(resumen.inasistencia_porcentaje)} nota={`${NO_ASISTIO.toLocaleString("es-PE")} de ${cantidad(ATENDIDA + EN_ESPERA + NO_ASISTIO, "cita", "citas")} con asistencia registrada`} />
        <Indicador nombre="Facturación" valor={soles(resumen.facturado_total)} nota={cantidad(resumen.comprobantes, "comprobante", "comprobantes")} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Grafico
          titulo="Ocupación por consultorio"
          descripcion="Bloques reservados sobre los bloques disponibles del periodo, de lunes a sábado"
          series={SERIE}
          limite={100}
          filas={ocupacion.map((o) => ({
            id: o.id_consultorio,
            nombre: `${o.consultorio} · Piso ${o.piso}`,
            valores: [o.ocupacion_porcentaje ?? 0],
            etiqueta: porcentaje(o.ocupacion_porcentaje),
            detalle: [
              { nombre: "de ocupación", valor: porcentaje(o.ocupacion_porcentaje) },
              { nombre: "bloques reservados", valor: String(o.bloques_ocupados) },
              { nombre: "bloques disponibles", valor: String(o.bloques_disponibles) },
            ],
          }))}
          columnas={["Consultorio", "Reservados", "Disponibles", "Ocupación"]}
          celdas={ocupacion.map((o) => [o.consultorio, o.bloques_ocupados, o.bloques_disponibles, porcentaje(o.ocupacion_porcentaje)])}
          vacio="No hay consultorios activos."
        />
        <Grafico
          titulo="Facturación por convenio"
          descripcion="Comprobantes emitidos en el periodo, sin los anulados"
          series={SERIES_INGRESO}
          filas={ingresos.map((i) => ({
            id: i.id_convenio,
            nombre: i.convenio,
            valores: [i.monto_cubierto, i.copago],
            etiqueta: soles(i.total),
            detalle: [
              { nombre: SERIES_INGRESO[0].nombre, valor: soles(i.monto_cubierto), color: SERIES_INGRESO[0].color },
              { nombre: SERIES_INGRESO[1].nombre, valor: soles(i.copago), color: SERIES_INGRESO[1].color },
              { nombre: "en total", valor: soles(i.total) },
              { nombre: "comprobantes", valor: String(i.comprobantes) },
            ],
          }))}
          columnas={["Convenio", "Comprobantes", "Convenio paga", "Copago", "Total"]}
          celdas={ingresos.map((i) => [i.convenio, i.comprobantes, soles(i.monto_cubierto), soles(i.copago), soles(i.total)])}
          vacio="No se emitieron comprobantes en este periodo."
        />
        <Grafico
          titulo="Espera por especialidad"
          descripcion="Minutos promedio desde la llegada registrada en admisión hasta el inicio de la consulta"
          series={SERIE}
          filas={conEspera.map((e) => ({
            id: e.id_especialidad,
            nombre: e.especialidad,
            valores: [e.espera_promedio_minutos!],
            etiqueta: minutos(e.espera_promedio_minutos),
            detalle: [
              { nombre: "de espera promedio", valor: minutos(e.espera_promedio_minutos) },
              { nombre: "atenciones medidas", valor: String(e.atenciones_con_espera) },
            ],
          }))}
          columnas={["Especialidad", "Atenciones medidas", "Espera promedio"]}
          celdas={conEspera.map((e) => [e.especialidad, e.atenciones_con_espera, minutos(e.espera_promedio_minutos)])}
          vacio="No hay consultas iniciadas en este periodo."
        />
        <Grafico
          titulo="Inasistencia por especialidad"
          descripcion="Pacientes que no asistieron sobre las citas con asistencia registrada"
          series={SERIE}
          limite={100}
          filas={conAsistencia.map((e) => ({
            id: e.id_especialidad,
            nombre: e.especialidad,
            valores: [e.inasistencia_porcentaje!],
            etiqueta: porcentaje(e.inasistencia_porcentaje),
            detalle: [
              { nombre: "de inasistencia", valor: porcentaje(e.inasistencia_porcentaje) },
              { nombre: "no asistieron", valor: String(e.inasistencias) },
              { nombre: "citas con asistencia registrada", valor: String(e.citas_con_asistencia) },
            ],
          }))}
          columnas={["Especialidad", "No asistieron", "Con asistencia registrada", "Inasistencia"]}
          celdas={conAsistencia.map((e) => [e.especialidad, e.inasistencias, e.citas_con_asistencia, porcentaje(e.inasistencia_porcentaje)])}
          vacio="No hay citas con asistencia registrada en este periodo."
        />
      </div>
      <p className="text-xs text-slate-500">
        Del {fechaCorta(filtros.desde)} al {fechaCorta(filtros.hasta)} · {cantidad(resumen.citas, "cita", "citas")} · Calculado a las {hora(datos.generado_en)} en {datos.tiempo_calculo_ms} ms
      </p>
    </>
  );
}
