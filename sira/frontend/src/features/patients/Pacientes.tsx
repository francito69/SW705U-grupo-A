import { useQuery } from "@tanstack/react-query";
import { FileText, UserPlus, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Modal } from "../../components/Modal";
import { Boton, Campo, Cargando, EncabezadoPagina, Entrada, Selector, Tarjeta, Vacio } from "../../components/ui";
import { TIPO_DOCUMENTO } from "../../services/formato";
import { catalogos, pacientes } from "../../services/recursos";
import type { PacienteDatos } from "../../services/tipos";
import { useSesion } from "../auth/sesion";
import { Tabla } from "../common/Tabla";
import { useAccion } from "../common/useAccion";

const VACIO: PacienteDatos = {
  tipo_documento: "DNI",
  numero_documento: "",
  nombres: "",
  apellido_paterno: "",
  apellido_materno: "",
  fecha_nacimiento: "",
  sexo: "",
  telefono: "",
  email: "",
  direccion: "",
  id_convenio: "",
};

export default function Pacientes() {
  const { usuario } = useSesion();
  const [q, setQ] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const lista = useQuery({ queryKey: ["pacientes", q], queryFn: () => pacientes.buscar({ q: q || undefined, limite: 30 }) });
  return (
    <>
      <EncabezadoPagina titulo="Pacientes" subtitulo="Búsqueda por documento o nombre">
        <Entrada className="min-w-0 sm:w-72" value={q} onChange={(e) => setQ(e.target.value)} placeholder="DNI o apellidos" aria-label="Buscar paciente" />
        {usuario?.rol === "ADMISION" && (
          <Boton icono={UserPlus} onClick={() => setNuevo(true)}>
            Registrar
          </Boton>
        )}
      </EncabezadoPagina>
      <Tarjeta>
        {lista.isLoading ? (
          <Cargando />
        ) : !lista.data?.length ? (
          <Vacio icono={Users} titulo="Sin resultados" />
        ) : (
          <Tabla columnas={["Tipo de documento", "Número de documento", "Paciente", "Edad", "Celular", "Convenio", ...(usuario?.rol === "MEDICO" ? ["Historia"] : [])]}>
            {lista.data.map((p) => (
              <tr key={p.id_paciente}>
                <td>{TIPO_DOCUMENTO[p.tipo_documento]}</td>
                <td className="tabular-nums">{p.numero_documento}</td>
                <td className="font-medium">{p.nombre_completo}</td>
                <td>{p.edad}</td>
                <td>{p.telefono}</td>
                <td>{p.convenio?.nombre_institucion}</td>
                {usuario?.rol === "MEDICO" && (
                  <td>
                    <Link className="inline-flex items-center gap-1 font-semibold text-sira-700" to={`/historia/${p.id_paciente}`}>
                      <FileText className="size-4" />
                      Historia
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </Tabla>
        )}
      </Tarjeta>
      {nuevo && <Registro onCerrar={() => setNuevo(false)} />}
    </>
  );
}

function Registro({ onCerrar }: { onCerrar: () => void }) {
  const [datos, setDatos] = useState(VACIO);
  const convenios = useQuery({ queryKey: ["convenios"], queryFn: catalogos.convenios });
  const guardar = useAccion(
    () => pacientes.registrar({ ...datos, email: datos.email || null, direccion: datos.direccion || null }),
    "Paciente registrado",
    onCerrar,
  );
  const campo = (nombre: keyof PacienteDatos) => ({
    value: datos[nombre],
    onChange: (e: { target: { value: string } }) => setDatos({ ...datos, [nombre]: e.target.value }),
  });
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    guardar.mutate(undefined);
  };
  return (
    <Modal abierto titulo="Registrar paciente" onCerrar={onCerrar} ancho="xl">
      <form onSubmit={enviar} className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Tipo de documento">
          <Selector {...campo("tipo_documento")}>
            <option value="DNI">DNI</option>
            <option value="CE">Carné de extranjería</option>
            <option value="PASAPORTE">Pasaporte</option>
          </Selector>
        </Campo>
        <Campo etiqueta="Número" requerido>
          <Entrada {...campo("numero_documento")} required />
        </Campo>
        <Campo etiqueta="Nombres" requerido>
          <Entrada {...campo("nombres")} required />
        </Campo>
        <Campo etiqueta="Apellido paterno" requerido>
          <Entrada {...campo("apellido_paterno")} required />
        </Campo>
        <Campo etiqueta="Apellido materno" requerido>
          <Entrada {...campo("apellido_materno")} required />
        </Campo>
        <Campo etiqueta="Fecha de nacimiento" requerido>
          <Entrada type="date" {...campo("fecha_nacimiento")} required />
        </Campo>
        <Campo etiqueta="Sexo" requerido>
          <Selector {...campo("sexo")} required>
            <option value="">Seleccione</option>
            <option value="F">Femenino</option>
            <option value="M">Masculino</option>
          </Selector>
        </Campo>
        <Campo etiqueta="Celular" requerido>
          <Entrada {...campo("telefono")} required />
        </Campo>
        <Campo etiqueta="Correo">
          <Entrada type="email" {...campo("email")} />
        </Campo>
        <Campo etiqueta="Dirección">
          <Entrada {...campo("direccion")} />
        </Campo>
        <Campo etiqueta="Convenio" requerido className="sm:col-span-2">
          <Selector value={datos.id_convenio} onChange={(e) => setDatos({ ...datos, id_convenio: e.target.value ? Number(e.target.value) : "" })} required>
            <option value="">Seleccione</option>
            {convenios.data?.map((c) => (
              <option key={c.id_convenio} value={c.id_convenio}>
                {c.nombre_institucion}
              </option>
            ))}
          </Selector>
        </Campo>
        <Boton type="submit" cargando={guardar.isPending} className="sm:col-span-2">
          Guardar paciente
        </Boton>
      </form>
    </Modal>
  );
}
