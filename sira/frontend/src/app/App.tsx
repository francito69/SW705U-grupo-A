import { Activity, Bell, CalendarDays, FlaskConical, LogOut, ScrollText, Stethoscope, Users, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Boton, Cargando, cx } from "../components/ui";
import Agenda from "../features/appointments/Agenda";
import Auditoria from "../features/audit/Auditoria";
import Ingreso from "../features/auth/Ingreso";
import { useSesion } from "../features/auth/sesion";
import Consultas from "../features/hce/Consultas";
import Historia from "../features/hce/Historia";
import Laboratorio from "../features/laboratory/Laboratorio";
import Notificaciones from "../features/notifications/Notificaciones";
import Pacientes from "../features/patients/Pacientes";
import Triaje from "../features/triage/Triaje";
import { ETIQUETA_ROL } from "../services/formato";
import type { Rol } from "../services/tipos";

interface Seccion {
  ruta: string;
  texto: string;
  icono: LucideIcon;
  roles: Rol[];
  vista: ReactNode;
}

const SECCIONES: Seccion[] = [
  { ruta: "/pacientes", texto: "Pacientes", icono: Users, roles: ["ADMISION", "MEDICO", "ENFERMERA", "GERENCIA"], vista: <Pacientes /> },
  { ruta: "/agenda", texto: "Agenda", icono: CalendarDays, roles: ["ADMISION"], vista: <Agenda /> },
  { ruta: "/triaje", texto: "Triaje", icono: Activity, roles: ["ENFERMERA"], vista: <Triaje /> },
  { ruta: "/consultas", texto: "Consultas", icono: Stethoscope, roles: ["MEDICO"], vista: <Consultas /> },
  { ruta: "/laboratorio", texto: "Laboratorio", icono: FlaskConical, roles: ["LABORATORIO", "MEDICO"], vista: <Laboratorio /> },
  { ruta: "/auditoria", texto: "Auditoría", icono: ScrollText, roles: ["ADMINISTRADOR", "GERENCIA"], vista: <Auditoria /> },
  { ruta: "/notificaciones", texto: "Notificaciones", icono: Bell, roles: ["ADMINISTRADOR"], vista: <Notificaciones /> },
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
    <div className="min-h-screen">
      <header className="no-imprimir bg-sira-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <strong className="text-lg">SIRA</strong>
          <nav className="flex flex-1 flex-wrap gap-1">
            {visibles.map(({ ruta, texto, icono: Icono }) => (
              <NavLink
                key={ruta}
                to={ruta}
                className={({ isActive }) => cx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm", isActive ? "bg-white/20 font-semibold" : "hover:bg-white/10")}
              >
                <Icono className="size-4" />
                {texto}
              </NavLink>
            ))}
          </nav>
          <span className="text-sm">
            {usuario.medico?.nombre_completo ?? usuario.username} · {ETIQUETA_ROL[usuario.rol]}
          </span>
          <Boton variante="secundario" tamano="sm" icono={LogOut} onClick={salir}>
            Salir
          </Boton>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Routes>
          {visibles.map((s) => (
            <Route key={s.ruta} path={s.ruta} element={s.vista} />
          ))}
          {usuario.rol === "MEDICO" && <Route path="/historia/:id" element={<Historia />} />}
          <Route path="*" element={inicio ? <Navigate to={inicio} replace /> : <p>Su rol todavía no tiene pantallas en SIRA.</p>} />
        </Routes>
      </main>
    </div>
  );
}
