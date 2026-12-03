import { useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Modal } from "../../components/Modal";
import { Boton, Campo, Cargando, EncabezadoPagina, Entrada, Insignia, Tarjeta, Vacio } from "../../components/ui";
import { hora, hoyISO } from "../../services/formato";
import { atenciones, citas } from "../../services/recursos";
import type { Cita } from "../../services/tipos";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

const CAMPOS = [
  ["presion_sistolica", "Presión sistólica", true],
  ["presion_diastolica", "Presión diastólica", true],
  ["temperatura", "Temperatura (°C)", true],
  ["frecuencia_cardiaca", "Frecuencia cardiaca", true],
  ["frecuencia_respiratoria", "Frecuencia respiratoria", false],
  ["saturacion_oxigeno", "Saturación O₂ (%)", false],
  ["peso", "Peso (kg)", true],
  ["talla", "Talla (m)", true],
] as const;

export default function Triaje() {
  const [cita, setCita] = useState<Cita | null>(null);
  const lista = useQuery({ queryKey: ["citas", "espera"], queryFn: () => citas.listar({ fecha: hoyISO(), estado: "EN_ESPERA" }) });
  return (
    <>
      <EncabezadoPagina titulo="Triaje" subtitulo="Pacientes en espera hoy" />
      <Tarjeta>
        {lista.isLoading ? (
          <Cargando />
        ) : !lista.data?.length ? (
          <Vacio icono={Activity} titulo="No hay pacientes en espera" />
        ) : (
          <Tabla columnas={["Hora", "Paciente", "Médico", ""]}>
            {lista.data.map((c) => (
              <tr key={c.id_cita}>
                <td>{hora(c.fecha_hora_inicio)}</td>
                <td>{c.paciente.nombre_completo}</td>
                <td>{c.medico.nombre_completo}</td>
                <td>
                  {c.atencion?.triaje ? (
                    <Insignia tono="exito">Triaje registrado</Insignia>
                  ) : (
                    <Boton tamano="sm" onClick={() => setCita(c)}>
                      Registrar triaje
                    </Boton>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {cita && <Formulario cita={cita} onCerrar={() => setCita(null)} />}
    </>
  );
}

function Formulario({ cita, onCerrar }: { cita: Cita; onCerrar: () => void }) {
  const [valores, setValores] = useState<Record<string, string>>({});
  const numero = (n: string) => (valores[n] ? Number(valores[n]) : null);
  const guardar = useAccion(
    () =>
      atenciones.triaje(cita.id_cita, {
        presion_sistolica: Number(valores.presion_sistolica),
        presion_diastolica: Number(valores.presion_diastolica),
        temperatura: Number(valores.temperatura),
        frecuencia_cardiaca: Number(valores.frecuencia_cardiaca),
        frecuencia_respiratoria: numero("frecuencia_respiratoria"),
        saturacion_oxigeno: numero("saturacion_oxigeno"),
        peso: Number(valores.peso),
        talla: Number(valores.talla),
        observaciones: valores.observaciones || null,
      }),
    "Triaje registrado",
    onCerrar,
  );
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    guardar.mutate(undefined);
  };
  return (
    <Modal abierto titulo="Signos vitales" descripcion={cita.paciente.nombre_completo} onCerrar={onCerrar} ancho="xl">
      <form onSubmit={enviar} className="grid gap-3 sm:grid-cols-2">
        {CAMPOS.map(([nombre, etiqueta, requerido]) => (
          <Campo key={nombre} etiqueta={etiqueta} requerido={requerido}>
            <Entrada
              type="number"
              step="any"
              required={requerido}
              value={valores[nombre] ?? ""}
              onChange={(e) => setValores({ ...valores, [nombre]: e.target.value })}
            />
          </Campo>
        ))}
        <Campo etiqueta="Observaciones" className="sm:col-span-2">
          <Entrada value={valores.observaciones ?? ""} onChange={(e) => setValores({ ...valores, observaciones: e.target.value })} />
        </Campo>
        <Boton type="submit" className="sm:col-span-2" cargando={guardar.isPending}>
          Guardar triaje
        </Boton>
      </form>
    </Modal>
  );
}
