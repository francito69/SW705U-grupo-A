import { useQuery } from "@tanstack/react-query";
import { LogIn } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Aviso, Boton, Campo, Entrada, Tarjeta } from "../../components/ui";
import { mensajeError } from "../../services/api";
import { ETIQUETA_ROL } from "../../services/formato";
import { auth } from "../../services/recursos";
import { useSesion } from "./sesion";

export default function Ingreso() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  const demo = useQuery({ queryKey: ["demo"], queryFn: auth.demo });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError("");
    try {
      await entrar(username, password);
      navegar("/", { replace: true });
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-4 py-8">
      <header className="text-center">
        <h1 className="text-3xl font-bold text-sira-900">SIRA</h1>
        <p className="text-sm text-slate-500">Clínica San Rafael S.A.C.</p>
      </header>
      <Tarjeta className="p-5">
        <form onSubmit={enviar} className="space-y-4">
          <Campo etiqueta="Usuario" requerido>
            <Entrada value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </Campo>
          <Campo etiqueta="Contraseña" requerido>
            <Entrada type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Campo>
          {error && <Aviso tono="peligro">{error}</Aviso>}
          <Boton type="submit" icono={LogIn} cargando={enviando} className="w-full">
            Ingresar
          </Boton>
        </form>
      </Tarjeta>
      {demo.data && (
        <Tarjeta className="p-4">
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Cuentas ficticias de demostración</p>
          <div className="flex flex-wrap gap-2">
            {demo.data.cuentas.map((c) => (
              <Boton
                key={c.username}
                variante="secundario"
                tamano="sm"
                onClick={() => {
                  setUsername(c.username);
                  setPassword(demo.data.password);
                }}
              >
                {ETIQUETA_ROL[c.rol]} · {c.username}
              </Boton>
            ))}
          </div>
        </Tarjeta>
      )}
    </main>
  );
}
