import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, Globe } from "lucide-react";
import { useState } from "react";
import { Modal } from "../../components/Modal";
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Entrada, EstadoCitaInsignia, Insignia, Selector, Tarjeta, TituloTarjeta, Vacio } from "../../components/ui";
import { cantidad, fechaCorta, hora, hoyISO } from "../../services/formato";
import { catalogos, citas } from "../../services/recursos";
import type { Cita, Paciente } from "../../services/tipos";
import { SelectorPaciente } from "../common/SelectorPaciente";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

// Las reservas del portal llegan sin que admisión haga nada: la agenda se refresca sola y al volver a la pestaña.
const EN_VIVO = { refetchInterval: 15_000, refetchOnWindowFocus: "always" } as const;

export default function Agenda() {
  const [fecha, setFecha] = useState(hoyISO());
  const [reservando, setReservando] = useState(false);
  const [cancelando, setCancelando] = useState<Cita | null>(null);
  const [viendoPortal, setViendoPortal] = useState(false);
  const lista = useQuery({ queryKey: ["citas", fecha], queryFn: () => citas.listar({ fecha }), ...EN_VIVO });
  const portal = useQuery({
    queryKey: ["citas", "portal"],
    queryFn: () => citas.listar({ desde: hoyISO(), estado: "CONFIRMADA", canal: "PORTAL_WEB" }),
    ...EN_VIVO,
  });
  const llegada = useAccion(citas.llegada, "Llegada registrada");
  const falta = useAccion(citas.inasistencia, "Inasistencia registrada");
  return (
    <>
      <EncabezadoPagina titulo="Agenda" subtitulo="Citas del día">
        <Entrada className="min-w-0 sm:w-44" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha" />
        <Boton icono={CalendarPlus} onClick={() => setReservando(true)}>
          Nueva cita
        </Boton>
      </EncabezadoPagina>
      {!!portal.data?.length && (
        <Tarjeta className="mb-4 flex flex-wrap items-center gap-3 px-4 py-2.5">
          <Globe className="size-4.5 text-sira-900" />
          <p className="flex-1 text-sm text-slate-800">
            <strong>{cantidad(portal.data.length, "reserva próxima", "reservas próximas")}</strong> desde el portal del paciente
          </p>
          <Boton tamano="sm" variante="secundario" onClick={() => setViendoPortal(true)}>
            Ver reservas
          </Boton>
        </Tarjeta>
      )}
      <Tarjeta>
        {lista.isLoading ? (
          <Cargando />
        ) : !lista.data?.length ? (
          <Vacio icono={CalendarDays} titulo="No hay citas para esta fecha" />
        ) : (
          <Tabla columnas={["Hora", "Paciente", "Médico", "Consultorio", "Estado", "Acciones"]}>
            {lista.data.map((c) => (
              <tr key={c.id_cita}>
                <td>{hora(c.fecha_hora_inicio)}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {c.paciente.nombre_completo}
                    {c.canal_agendamiento === "PORTAL_WEB" && <Insignia tono="violeta">Portal web</Insignia>}
                  </div>
                </td>
                <td>{c.medico.nombre_completo}</td>
                <td>{c.consultorio.numero}</td>
                <td>
                  <EstadoCitaInsignia estado={c.estado} />
                </td>
                <td>
                  {c.estado === "CONFIRMADA" && (
                    <div className="flex flex-wrap gap-1">
                      <Boton tamano="sm" variante="exito" onClick={() => llegada.mutate(c.id_cita)}>
                        Llegó
                      </Boton>
                      <Boton tamano="sm" variante="secundario" onClick={() => falta.mutate(c.id_cita)}>
                        No asistió
                      </Boton>
                      <Boton tamano="sm" variante="peligro" onClick={() => setCancelando(c)}>
                        Cancelar
                      </Boton>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {reservando && <Reserva inicial={fecha} onCerrar={() => setReservando(false)} />}
      {cancelando && <Cancelacion cita={cancelando} onCerrar={() => setCancelando(null)} />}
      {viendoPortal && (
        <ReservasPortal
          reservas={portal.data ?? []}
          onVerDia={(dia) => {
            setFecha(dia);
            setViendoPortal(false);
          }}
          onCerrar={() => setViendoPortal(false)}
        />
      )}
    </>
  );
}

function ReservasPortal({ reservas, onVerDia, onCerrar }: { reservas: Cita[]; onVerDia: (dia: string) => void; onCerrar: () => void }) {
  return (
    <Modal abierto titulo="Reservas del portal del paciente" onCerrar={onCerrar} ancho="2xl">
      <Tabla columnas={["Fecha", "Hora", "Paciente", "Médico", "Consultorio", "Agenda"]}>
        {reservas.map((c) => (
          <tr key={c.id_cita}>
            <td>{fechaCorta(c.fecha_hora_inicio)}</td>
            <td>{hora(c.fecha_hora_inicio)}</td>
            <td>{c.paciente.nombre_completo}</td>
            <td>
              {c.medico.nombre_completo}
              <span className="block text-xs text-slate-500">{c.medico.especialidad}</span>
            </td>
            <td>{c.consultorio.numero}</td>
            <td>
              <Boton tamano="sm" variante="secundario" onClick={() => onVerDia(c.fecha_hora_inicio.slice(0, 10))}>
                Ver día
              </Boton>
            </td>
          </tr>
        ))}
      </Tabla>
    </Modal>
  );
}

function Cancelacion({ cita, onCerrar }: { cita: Cita; onCerrar: () => void }) {
  const [motivo, setMotivo] = useState("");
  const cancelar = useAccion(() => citas.cancelar(cita.id_cita, motivo), "Cita cancelada", onCerrar);
  return (
    <Modal abierto titulo="Cancelar cita" descripcion={cita.paciente.nombre_completo} onCerrar={onCerrar}>
      <Campo etiqueta="Motivo" requerido>
        <Entrada value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </Campo>
      <Boton variante="peligro" className="mt-3" disabled={!motivo.trim()} cargando={cancelar.isPending} onClick={() => cancelar.mutate(undefined)}>
        Confirmar cancelación
      </Boton>
    </Modal>
  );
}

interface TurnoElegido {
  id_medico: number;
  id_consultorio: number;
  inicio: string;
}

function Reserva({ inicial, onCerrar }: { inicial: string; onCerrar: () => void }) {
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [especialidad, setEspecialidad] = useState(0);
  const [fecha, setFecha] = useState(inicial);
  const [turno, setTurno] = useState<TurnoElegido | null>(null);
  const especialidades = useQuery({ queryKey: ["especialidades"], queryFn: catalogos.especialidades });
  const libres = useQuery({
    queryKey: ["disponibilidad", fecha, especialidad],
    queryFn: () => citas.disponibilidad(fecha, especialidad),
    enabled: especialidad > 0,
  });
  const agendar = useAccion(
    () =>
      citas.agendar({
        id_paciente: paciente!.id_paciente,
        id_medico: turno!.id_medico,
        id_consultorio: turno!.id_consultorio,
        fecha_hora_inicio: turno!.inicio,
        canal_agendamiento: "ADMISION",
        enviar_recordatorio: true,
      }),
    "Cita confirmada",
    onCerrar,
  );
  return (
    <Modal abierto titulo="Nueva cita" onCerrar={onCerrar} ancho="2xl">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <SelectorPaciente elegido={paciente} onElegir={setPaciente} />
        </div>
        <Campo etiqueta="Especialidad" requerido>
          <Selector
            value={especialidad}
            onChange={(e) => {
              setEspecialidad(Number(e.target.value));
              setTurno(null);
            }}
          >
            <option value={0}>Seleccione</option>
            {especialidades.data?.map((x) => (
              <option key={x.id_especialidad} value={x.id_especialidad}>
                {x.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Fecha" requerido>
          <Entrada
            type="date"
            min={hoyISO()}
            value={fecha}
            onChange={(e) => {
              setFecha(e.target.value);
              setTurno(null);
            }}
          />
        </Campo>
      </div>
      {libres.data?.mensaje && (
        <Aviso tono="alerta" className="mt-3">
          {libres.data.mensaje}
        </Aviso>
      )}
      {libres.data?.medicos.map((m) => (
        <Tarjeta key={m.id_medico} className="mt-3">
          <TituloTarjeta titulo={m.nombre_completo} />
          <div className="flex flex-wrap gap-1.5 p-3">
            {m.turnos
              .filter((t) => t.estado === "LIBRE" && t.id_consultorio_sugerido)
              .map((t) => (
                <Boton
                  key={t.inicio}
                  tamano="sm"
                  variante={turno?.inicio === t.inicio && turno.id_medico === m.id_medico ? "primario" : "secundario"}
                  onClick={() => setTurno({ id_medico: m.id_medico, id_consultorio: t.id_consultorio_sugerido!, inicio: t.inicio })}
                >
                  {hora(t.inicio)}
                </Boton>
              ))}
            {!m.libres && <span className="text-sm text-slate-500">Sin turnos libres</span>}
          </div>
        </Tarjeta>
      ))}
      <Boton className="mt-4 w-full" disabled={!paciente || !turno} cargando={agendar.isPending} onClick={() => agendar.mutate(undefined)}>
        Confirmar cita
      </Boton>
    </Modal>
  );
}
