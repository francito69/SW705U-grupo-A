import type { ReactNode } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Boton, Cargando, cx } from "../components/ui";
import Agenda from "../features/appointments/Agenda";
import Auditoria from "../features/audit/Auditoria";
import Ingreso from "../features/auth/Ingreso";
import Facturacion from "../features/billing/Facturacion";
import { useSesion } from "../features/auth/sesion";
import Consultas from "../features/hce/Consultas";
import Historia from "../features/hce/Historia";
import Laboratorio from "../features/laboratory/Laboratorio";
import Notificaciones from "../features/notifications/Notificaciones";
import Pacientes from "../features/patients/Pacientes";
import Tablero from "../features/reports/Tablero";
import Triaje from "../features/triage/Triaje";
import { ETIQUETA_ROL } from "../services/formato";
import type { Rol } from "../services/tipos";

interface Seccion {
  ruta: string;
  texto: string;
  roles: Rol[];
  vista: ReactNode;
}

const SECCIONES: Seccion[] = [
  { ruta: "/tablero", texto: "Tablero", roles: ["GERENCIA"], vista: <Tablero /> },
  { ruta: "/pacientes", texto: "Pacientes", roles: ["ADMISION", "MEDICO", "ENFERMERA", "GERENCIA"], vista: <Pacientes /> },
  { ruta: "/agenda", texto: "Agenda", roles: ["ADMISION"], vista: <Agenda /> },
  { ruta: "/triaje", texto: "Triaje", roles: ["ENFERMERA"], vista: <Triaje /> },
  { ruta: "/consultas", texto: "Consultas", roles: ["MEDICO"], vista: <Consultas /> },
  { ruta: "/laboratorio", texto: "Laboratorio", roles: ["LABORATORIO", "MEDICO"], vista: <Laboratorio /> },
  { ruta: "/facturacion", texto: "Facturación", roles: ["CAJA", "GERENCIA"], vista: <Facturacion /> },
  { ruta: "/auditoria", texto: "Auditoría", roles: ["ADMINISTRADOR", "GERENCIA"], vista: <Auditoria /> },
  { ruta: "/notificaciones", texto: "Notificaciones", roles: ["ADMINISTRADOR"], vista: <Notificaciones /> },
];

export default function App() {
  const { usuario, cargando, salir } = useSesion();
  if (cargando) return <Cargando />;
  if (!usuario) {
    return (
      <Routes>
        <Route path="*" element={<Ingreso />} />
      </Routes>
    );
  }
  const visibles = SECCIONES.filter((s) => s.roles.includes(usuario.rol));
  const inicio = visibles[0]?.ruta;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-imprimir flex flex-wrap items-center gap-3 border-b border-slate-800 bg-white px-4 py-2.5">
        <img src="/logo-sira-rojo.png" alt="SIRA" className="h-10 w-auto" />
        <div className="flex-1 leading-tight">
          <p className="text-sm font-bold text-slate-900">Clínica San Rafael</p>
          <p className="text-xs text-slate-500">Sede San Borja</p>
        </div>
        <span className="text-sm text-slate-800">{usuario.medico?.nombre_completo ?? usuario.username}</span>
        <span className="border border-slate-800 px-2 py-0.5 text-xs uppercase text-slate-800">{ETIQUETA_ROL[usuario.rol]}</span>
        <Boton variante="secundario" tamano="sm" onClick={salir}>
          Salir
        </Boton>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav aria-label="Secciones" className="no-imprimir flex flex-wrap border-b border-slate-800 bg-white md:w-52 md:shrink-0 md:flex-col md:flex-nowrap md:border-b-0 md:border-r md:py-2">
          {visibles.map(({ ruta, texto }) => (
            <NavLink
              key={ruta}
              to={ruta}
              className={({ isActive }) =>
                cx("border-l-4 px-4 py-2.5 text-sm text-slate-800", isActive ? "border-sira-900 bg-sira-50 font-semibold" : "border-transparent hover:bg-slate-100")
              }
            >
              {texto}
            </NavLink>
          ))}
        </nav>
        <main className="min-w-0 flex-1 px-5 py-5">
          <Routes>
            {visibles.map((s) => (
              <Route key={s.ruta} path={s.ruta} element={s.vista} />
            ))}
            {usuario.rol === "MEDICO" && <Route path="/historia/:id" element={<Historia />} />}
            <Route path="*" element={inicio ? <Navigate to={inicio} replace /> : <p>Su rol todavía no tiene pantallas en SIRA.</p>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
