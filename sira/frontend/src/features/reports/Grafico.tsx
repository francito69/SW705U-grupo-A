import { useState, type ReactNode } from "react";
import { Boton, Tarjeta, TituloTarjeta, cx } from "../../components/ui";
import { Tabla } from "../common/Tabla";

export interface Serie {
  nombre: string;
  color: string;
}

export interface FilaGrafico {
  id: number;
  nombre: string;
  // Un valor por serie, en el mismo orden que las series del gráfico.
  valores: number[];
  etiqueta: string;
  detalle: { nombre: string; valor: string; color?: string }[];
}

interface GraficoProps {
  titulo: string;
  descripcion: string;
  series: Serie[];
  filas: FilaGrafico[];
  // Con límite, cada barra se dibuja sobre una pista que representa el total posible.
  limite?: number;
  columnas: string[];
  celdas: (string | number)[][];
  vacio: string;
}

export function Grafico({ titulo, descripcion, series, filas, limite, columnas, celdas, vacio }: GraficoProps) {
  const [tabla, setTabla] = useState(false);
  const maximo = limite ?? Math.max(...filas.map((f) => sumar(f.valores)), 0);
  return (
    <Tarjeta className="flex flex-col">
      <TituloTarjeta
        titulo={titulo}
        extra={
          filas.length > 0 && (
            <Boton variante="fantasma" tamano="sm" aria-pressed={tabla} onClick={() => setTabla(!tabla)}>
              {tabla ? "Ver gráfico" : "Ver tabla"}
            </Boton>
          )
        }
      />
      {filas.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">{vacio}</p>
      ) : tabla ? (
        <Tabla columnas={columnas}>
          {celdas.map((fila, i) => (
            <tr key={filas[i].id}>
              {fila.map((celda, j) => (
                <td key={columnas[j]} className={cx(j > 0 && "whitespace-nowrap tabular-nums")}>
                  {celda}
                </td>
              ))}
            </tr>
          ))}
        </Tabla>
      ) : (
        <div className="space-y-3 px-5 py-4">
          <p className="text-xs text-slate-500">{descripcion}</p>
          {series.length > 1 && <Leyenda series={series} />}
          <ul>
            {filas.map((fila) => (
              <Barra key={fila.id} fila={fila} series={series} maximo={maximo} conPista={limite !== undefined} />
            ))}
          </ul>
        </div>
      )}
    </Tarjeta>
  );
}

const sumar = (valores: number[]) => valores.reduce((total, v) => total + v, 0);

function Leyenda({ series }: { series: Serie[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-slate-600">
      {series.map((s) => (
        <span key={s.nombre} className="inline-flex items-center gap-1.5">
          <span className="size-2.5" style={{ background: s.color }} />
          {s.nombre}
        </span>
      ))}
    </div>
  );
}

function Barra({ fila, series, maximo, conPista }: { fila: FilaGrafico; series: Serie[]; maximo: number; conPista: boolean }) {
  const ancho = maximo ? Math.min(sumar(fila.valores) / maximo, 1) * 100 : 0;
  const visibles = fila.valores.map((valor, i) => ({ valor, color: series[i].color })).filter((s) => s.valor > 0);
  return (
    <li
      tabIndex={0}
      aria-label={`${fila.nombre}: ${fila.detalle.map((d) => `${d.nombre} ${d.valor}`).join(", ")}`}
      className="group relative grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-1.5 sm:grid-cols-[8.5rem_1fr_6.5rem] hover:bg-slate-50 focus-visible:bg-slate-50"
    >
      <span className="truncate text-sm text-slate-700" title={fila.nombre}>
        {fila.nombre}
      </span>
      <span className={cx("order-last col-span-2 block h-4 sm:order-none sm:col-span-1", conPista && "rounded-r-[4px] bg-serie-pista")}>
        <span className="flex h-full gap-0.5 transition-[width] duration-300 group-hover:brightness-110" style={{ width: `${ancho}%` }}>
          {visibles.map((s, i) => (
            <span
              key={s.color}
              className={cx("h-full min-w-0.5", i === visibles.length - 1 && "rounded-r-[4px]")}
              style={{ background: s.color, flex: `${s.valor} 1 0` }}
            />
          ))}
        </span>
      </span>
      <span className="text-right text-sm font-semibold tabular-nums text-slate-900">{fila.etiqueta}</span>
      <Detalle fila={fila} />
    </li>
  );
}

function Detalle({ fila }: { fila: FilaGrafico }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-full left-0 z-10 sm:left-34 hidden min-w-48 border border-slate-800 bg-white px-3 py-2 text-xs shadow-md group-hover:block group-focus-visible:block"
    >
      <p className="mb-1 text-slate-500">{fila.nombre}</p>
      {fila.detalle.map((d) => (
        <p key={d.nombre} className="flex items-center gap-2 whitespace-nowrap">
          {d.color && <span className="h-0.5 w-3" style={{ background: d.color }} />}
          <strong className="text-slate-900">{d.valor}</strong>
          <span className="text-slate-500">{d.nombre}</span>
        </p>
      ))}
    </div>
  );
}

export function Indicador({ nombre, valor, nota }: { nombre: string; valor: string; nota: ReactNode }) {
  return (
    <Tarjeta className="px-5 py-4">
      <p className="text-sm text-slate-600">{nombre}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900">{valor}</p>
      <p className="mt-1 text-xs text-slate-500">{nota}</p>
    </Tarjeta>
  );
}
