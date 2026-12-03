import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus } from "lucide-react";
import { useState } from "react";
import { Modal } from "../../components/Modal";
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Entrada, EstadoCitaInsignia, Selector, Tarjeta, TituloTarjeta, Vacio } from "../../components/ui";
import { hora, hoyISO } from "../../services/formato";
import { catalogos, citas, pacientes } from "../../services/recursos";
import type { Cita } from "../../services/tipos";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

export default function Agenda() {
  const [fecha, setFecha] = useState(hoyISO());
  const [reservando, setReservando] = useState(false);
  const [cancelando, setCancelando] = useState<Cita | null>(null);
  const lista = useQuery({ queryKey: ["citas", fecha], queryFn: () => citas.listar({ fecha }) });
  const llegada = useAccion(citas.llegada, "Llegada registrada");
  const falta = useAccion(citas.inasistencia, "Inasistencia registrada");
  return (
    <>
      <EncabezadoPagina titulo="Agenda" subtitulo="Citas del día">
        <Entrada type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha" />
        <Boton icono={CalendarPlus} onClick={() => setReservando(true)}>
          Nueva cita
        </Boton>
      </EncabezadoPagina>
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
                <td>{c.paciente.nombre_completo}</td>
                <td>{c.medico.nombre_completo}</td>
                <td>{c.consultorio.numero}</td>
                <td>
                  <EstadoCitaInsignia estado={c.estado} />
                </td>
                <td className="flex flex-wrap gap-1">
                  {c.estado === "CONFIRMADA" && (
                    <>
                      <Boton tamano="sm" variante="exito" onClick={() => llegada.mutate(c.id_cita)}>
                        Llegó
                      </Boton>
                      <Boton tamano="sm" variante="secundario" onClick={() => falta.mutate(c.id_cita)}>
                        No asistió
                      </Boton>
                      <Boton tamano="sm" variante="peligro" onClick={() => setCancelando(c)}>
                        Cancelar
                      </Boton>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {reservando && <Reserva inicial={fecha} onCerrar={() => setReservando(false)} />}
      {cancelando && <Cancelacion cita={cancelando} onCerrar={() => setCancelando(null)} />}
    </>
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
  const [q, setQ] = useState("");
  const [idPaciente, setIdPaciente] = useState(0);
  const [especialidad, setEspecialidad] = useState(0);
  const [fecha, setFecha] = useState(inicial);
  const [turno, setTurno] = useState<TurnoElegido | null>(null);
  const encontrados = useQuery({ queryKey: ["pacientes", q], queryFn: () => pacientes.buscar({ q, limite: 8 }), enabled: q.length >= 3 });
  const especialidades = useQuery({ queryKey: ["especialidades"], queryFn: catalogos.especialidades });
  const libres = useQuery({
    queryKey: ["disponibilidad", fecha, especialidad],
    queryFn: () => citas.disponibilidad(fecha, especialidad),
    enabled: especialidad > 0,
  });
  const agendar = useAccion(
    () =>
      citas.agendar({
        id_paciente: idPaciente,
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
        <Campo etiqueta="Buscar paciente" ayuda="Escriba al menos 3 caracteres">
          <Entrada
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdPaciente(0);
            }}
          />
        </Campo>
        <Campo etiqueta="Paciente" requerido>
          <Selector value={idPaciente} onChange={(e) => setIdPaciente(Number(e.target.value))}>
            <option value={0}>Seleccione</option>
            {encontrados.data?.map((p) => (
              <option key={p.id_paciente} value={p.id_paciente}>
                {p.numero_documento} · {p.nombre_completo}
              </option>
            ))}
          </Selector>
        </Campo>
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
      <Boton className="mt-4 w-full" disabled={!idPaciente || !turno} cargando={agendar.isPending} onClick={() => agendar.mutate(undefined)}>
        Confirmar cita
      </Boton>
    </Modal>
  );
}
