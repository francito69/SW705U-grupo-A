import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { sesion } from "../../services/api";
import { auth } from "../../services/recursos";
import type { UsuarioSesion } from "../../services/tipos";

interface ContextoSesion {
  usuario: UsuarioSesion | null;
  cargando: boolean;
  entrar: (username: string, password: string) => Promise<void>;
  salir: () => void;
}

const Contexto = createContext<ContextoSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const consultas = useQueryClient();
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [cargando, setCargando] = useState(() => Boolean(sesion.leer()));

  const salir = useCallback(() => {
    sesion.borrar();
    consultas.clear();
    setUsuario(null);
  }, [consultas]);

  useEffect(() => {
    if (sesion.leer()) auth.yo().then(setUsuario).catch(salir).finally(() => setCargando(false));
    window.addEventListener("sira:sesion-expirada", salir);
    return () => window.removeEventListener("sira:sesion-expirada", salir);
  }, [salir]);

  const entrar = useCallback(async (username: string, password: string) => {
    const respuesta = await auth.login(username, password);
    sesion.guardar(respuesta.access_token);
    setUsuario(respuesta.usuario);
  }, []);

  return <Contexto.Provider value={{ usuario, cargando, entrar, salir }}>{children}</Contexto.Provider>;
}

export function useSesion(): ContextoSesion {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useSesion debe usarse dentro de ProveedorSesion");
  return contexto;
}
