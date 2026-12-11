import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Aviso, Boton, Campo, Entrada } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { auth } from "../../services/recursos";
import type { CuentasDemo } from "../../services/tipos";
import { useSesion } from "./sesion";

type Cuenta = CuentasDemo["cuentas"][number];

const ORDEN = ["ADMISION", "ENFERMERA", "MEDICO", "LABORATORIO", "CAJA", "GERENCIA", "ADMINISTRADOR"];
const NOMBRE_CORTO: Record<string, string> = {
  ADMISION: "Admisión",
  ENFERMERA: "Enfermería",
  LABORATORIO: "Laboratorio",
  CAJA: "Caja",
  GERENCIA: "Gerencia",
  ADMINISTRADOR: "Administrador",
};

// La descripción de un médico es "Especialidad · Dr. Nombre Apellido".
function etiqueta(cuenta: Cuenta): string {
  if (cuenta.rol !== "MEDICO") return NOMBRE_CORTO[cuenta.rol];
  const partes = (cuenta.descripcion.split("· ")[1] ?? cuenta.username).split(" ");
  return `${partes[0]} ${partes[partes.length - 1]}`;
}

export default function Ingreso() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  const demo = useQuery({ queryKey: ["demo"], queryFn: auth.demo });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function ingresar(usuario: string, clave: string) {
    setEnviando(true);
    setError("");
    try {
      await entrar(usuario, clave);
      navegar("/", { replace: true });
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(false);
    }
  }

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    ingresar(username, password);
  };

  const cuentas = [...(demo.data?.cuentas ?? [])].sort((a, b) => ORDEN.indexOf(a.rol) - ORDEN.indexOf(b.rol));

  return (
    <main className="flex min-h-screen items-center justify-center bg-sira-900 px-4 py-8">
      <div className="w-full max-w-[400px] border border-slate-900 bg-white p-3.5">
        <div className="flex h-28 items-center justify-center bg-sira-900">
          <img src="/logo-sira.png" alt="SIRA · Sistema de Información Clínico Administrativo" className="h-20 w-auto" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-slate-900">Iniciar sesión</h1>
        <p className="text-xs text-slate-500">Clínica San Rafael S.A.C. · acceso por rol</p>
        <form onSubmit={enviar} className="mt-4 space-y-3.5">
          <Campo etiqueta="Usuario">
            <Entrada value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </Campo>
          <div>
            <label htmlFor="clave" className="mb-1 block text-xs text-slate-600">
              Contraseña
            </label>
            <div className="flex gap-1.5">
              <Entrada id="clave" type={visible ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              <Boton variante="secundario" aria-pressed={visible} onClick={() => setVisible(!visible)}>
                {visible ? "Ocultar" : "Ver"}
              </Boton>
            </div>
          </div>
          {error && <Aviso tono="peligro">{error}</Aviso>}
          <Boton type="submit" cargando={enviando} className="w-full">
            Ingresar
          </Boton>
        </form>
        {demo.data && (
          <details open className="mt-4 border-t border-slate-200 pt-3">
            <summary className="cursor-pointer text-xs text-slate-600">Acceso rápido (local)</summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {cuentas.map((c) => (
                <button
                  key={c.username}
                  type="button"
                  title={`${c.username} · ${c.descripcion}`}
                  disabled={enviando}
                  onClick={() => ingresar(c.username, demo.data.password)}
                  className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs text-slate-900 hover:border-sira-900 hover:bg-sira-50"
                >
                  {etiqueta(c)}
                </button>
              ))}
            </div>
          </details>
        )}
        <a href="/paciente/index.html" className="mt-4 block border border-slate-300 px-3 py-2 text-center text-sm font-semibold text-sira-900 hover:bg-sira-50">Portal para pacientes</a>
      </div>
    </main>
  );
}
