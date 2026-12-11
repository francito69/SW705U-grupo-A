import { useQuery } from "@tanstack/react-query";
import { Stethoscope } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Aviso, Boton, Cargando, EncabezadoPagina, Insignia, Tarjeta, TituloTarjeta, Vacio } from "../../components/ui";
import { hora, hoyISO } from "../../services/formato";
import { atenciones, citas } from "../../services/recursos";
import { useSesion } from "../auth/sesion";
import { Tabla } from "../common/Tabla";
import Consulta, { type Pendiente } from "./Consulta";

export default function Consultas() {
  const { usuario } = useSesion();
  const [abierta, setAbierta] = useState<Pendiente | null>(null);
  const hoy = useQuery({
    queryKey: ["citas", "medico"],
    queryFn: () => citas.listar({ fecha: hoyISO(), estado: "EN_ESPERA", id_medico: usuario?.medico?.id_medico }),
  });
  const urgencias = useQuery({ queryKey: ["en-curso"], queryFn: atenciones.enCurso });
  const pendientes: Pendiente[] = [
    ...(hoy.data ?? [])
      .filter((c) => c.atencion?.estado === "EN_CURSO")
      .map((c) => ({
        idAtencion: c.atencion!.id_atencion,
        idPaciente: c.paciente.id_paciente,
        paciente: c.paciente.nombre_completo,
        alergias: c.paciente.alergias,
        alertas: c.atencion!.alertas,
        detalle: `Cita ${hora(c.fecha_hora_inicio)}`,
      })),
    ...(urgencias.data ?? [])
      .filter((u) => u.tipo_atencion === "TOPICO_URGENCIA")
      .map((u) => ({
        idAtencion: u.id_atencion,
        idPaciente: u.paciente.id_paciente,
        paciente: u.paciente.nombre_completo,
        alergias: u.paciente.alergias,
        alertas: u.triaje?.alertas ?? [],
        detalle: "Urgencia",
      })),
  ];
  if (abierta) return <Consulta pendiente={abierta} onCerrar={() => setAbierta(null)} />;
  return (
    <>
      <EncabezadoPagina titulo="Consultas" subtitulo="Pacientes con triaje listos para atención" />
      <Tarjeta>
        <TituloTarjeta icono={Stethoscope} titulo="En espera" />
        {hoy.isLoading || urgencias.isLoading ? (
          <Cargando />
        ) : !pendientes.length ? (
          <Vacio icono={Stethoscope} titulo="No hay atenciones pendientes" />
        ) : (
          <Tabla columnas={["Tipo", "Paciente", "Alertas", "Acciones"]}>
            {pendientes.map((p) => (
              <tr key={p.idAtencion}>
                <td>{p.detalle}</td>
                <td className="font-medium">{p.paciente}</td>
                <td className="space-x-1 space-y-1">
                  {p.alergias && <Insignia tono="peligro">Alergia: {p.alergias}</Insignia>}
                  {p.alertas.map((a) => (
                    <Insignia key={a} tono="alerta">
                      {a}
                    </Insignia>
                  ))}
                </td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    <Boton tamano="sm" onClick={() => setAbierta(p)}>
                      Atender
                    </Boton>
                    <Link className="font-semibold text-sira-700" to={`/historia/${p.idPaciente}`}>
                      Historia
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {(hoy.isError || urgencias.isError) && (
        <Aviso tono="peligro" className="mt-3">
          No se pudo cargar la lista de atenciones.
        </Aviso>
      )}
    </>
  );
}
