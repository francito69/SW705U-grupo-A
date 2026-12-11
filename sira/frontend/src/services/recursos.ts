import { api } from "./api";
import type {
  Atencion,
  AtencionEnCurso,
  AtencionResumen,
  Cie10,
  Cita,
  Comprobante,
  CuentaPorCobrar,
  Liquidacion,
  PendienteFacturar,
  Consultorio,
  Convenio,
  CopagoEstimado,
  CuentasDemo,
  Disponibilidad,
  Especialidad,
  EstadoOrden,
  Examen,
  Orden,
  EstadoCita,
  FinalizarAtencion,
  HistoriaClinica,
  Medico,
  Notificacion,
  Paciente,
  RegistroAuditoria,
  SignosVitales,
  TableroGerencial,
  TipoDocumento,
  TokenSalida,
  UsuarioSesion,
} from "./tipos";

const datos = <T>(promesa: Promise<{ data: T }>) => promesa.then((r) => r.data);

export const auth = {
  login: (username: string, password: string) =>
    datos(api.post<TokenSalida>("/auth/login", { username, password })),
  yo: () => datos(api.get<UsuarioSesion>("/auth/me")),
  demo: () => datos(api.get<CuentasDemo>("/auth/demo")),
};

export const catalogos = {
  convenios: () => datos(api.get<Convenio[]>("/convenios")),
  especialidades: () => datos(api.get<Especialidad[]>("/especialidades")),
  medicos: (id_especialidad?: number) => datos(api.get<Medico[]>("/medicos", { params: { id_especialidad } })),
  consultorios: (libres_en?: string, excluir_cita?: number) =>
    datos(api.get<Consultorio[]>("/consultorios", { params: { libres_en, excluir_cita } })),
  cie10: (q: string) => datos(api.get<Cie10[]>("/diagnosticos-cie10", { params: { q, limite: 12 } })),
};

export const pacientes = {
  buscar: (params: { q?: string; tipo_documento?: TipoDocumento; numero_documento?: string; limite?: number }) =>
    datos(api.get<Paciente[]>("/pacientes", { params })),
  obtener: (id: number) => datos(api.get<Paciente>(`/pacientes/${id}`)),
  registrar: (cuerpo: Record<string, unknown>) => datos(api.post<Paciente>("/pacientes", cuerpo)),
  actualizar: (id: number, cuerpo: Record<string, unknown>) => datos(api.patch<Paciente>(`/pacientes/${id}`, cuerpo)),
  antecedentes: (id: number, cuerpo: { alergias: string | null; antecedentes_medicos: string | null }) =>
    datos(api.patch<Paciente>(`/pacientes/${id}/antecedentes`, cuerpo)),
  hce: (id: number, limite: number) =>
    datos(api.get<HistoriaClinica>(`/pacientes/${id}/hce`, { params: { limite } })),
  atenciones: (id: number) => datos(api.get<AtencionResumen[]>(`/pacientes/${id}/atenciones`)),
};

export interface FiltroCitas {
  fecha?: string;
  desde?: string;
  hasta?: string;
  estado?: EstadoCita;
  id_medico?: number;
  id_paciente?: number;
  canal?: "PORTAL_WEB";
}

export const citas = {
  listar: (params: FiltroCitas) => datos(api.get<Cita[]>("/citas", { params })),
  obtener: (id: number) => datos(api.get<Cita>(`/citas/${id}`)),
  disponibilidad: (fecha: string, id_especialidad: number, id_medico?: number) =>
    datos(api.get<Disponibilidad>("/citas/disponibilidad", { params: { fecha, id_especialidad, id_medico } })),
  copago: (id_paciente: number, id_medico: number, fecha: string) =>
    datos(api.get<CopagoEstimado>("/citas/copago-estimado", { params: { id_paciente, id_medico, fecha } })),
  agendar: (cuerpo: {
    id_paciente: number;
    id_medico: number;
    id_consultorio: number;
    fecha_hora_inicio: string;
    canal_agendamiento: string;
    enviar_recordatorio: boolean;
  }) => datos(api.post<Cita>("/citas", cuerpo)),
  llegada: (id: number) => datos(api.post<Cita>(`/citas/${id}/check-in`)),
  cancelar: (id: number, motivo: string) => datos(api.post<Cita>(`/citas/${id}/cancelar`, { motivo })),
  reprogramar: (
    id: number,
    cuerpo: { fecha_hora_inicio: string; id_medico: number; id_consultorio: number; motivo: string; enviar_recordatorio: boolean },
  ) => datos(api.post<Cita>(`/citas/${id}/reprogramar`, cuerpo)),
  inasistencia: (id: number) => datos(api.post<Cita>(`/citas/${id}/no-asistio`)),
};

export const atenciones = {
  triaje: (id_cita: number, signos: SignosVitales) => datos(api.post<Atencion>("/triajes", { id_cita, ...signos })),
  urgencia: (id_paciente: number, id_medico: number, signos: SignosVitales) =>
    datos(api.post<Atencion>("/urgencias", { id_paciente, id_medico, ...signos })),
  enCurso: () => datos(api.get<AtencionEnCurso[]>("/atenciones/en-curso")),
  obtener: (id: number) => datos(api.get<Atencion>(`/atenciones/${id}`)),
  iniciar: (id: number) => datos(api.post<Atencion>(`/atenciones/${id}/iniciar`)),
  finalizar: (id: number, cuerpo: FinalizarAtencion) => datos(api.post<Atencion>(`/atenciones/${id}/finalizar`, cuerpo)),
  anular: (id: number, motivo: string, password: string) =>
    datos(api.post<AtencionResumen>(`/atenciones/${id}/anular`, { motivo, password })),
};

export const auditoria = {
  listar: (params: Record<string, string | number | undefined>) =>
    datos(api.get<{ total: number; registros: RegistroAuditoria[] }>("/auditoria", { params })),
};

export const notificaciones = {
  bandeja: (estado?: string) =>
    datos(
      api.get<{ resumen: Record<string, number>; notificaciones: Notificacion[] }>("/notificaciones", {
        params: { estado, limite: 200 },
      }),
    ),
  procesar: () =>
    datos(api.post<{ procesadas: number; enviadas: number; reintentos: number; fallidas: number }>("/notificaciones/procesar")),
};

export const laboratorio = {
  examenes: () => datos(api.get<Examen[]>("/laboratorio/examenes")),
  ordenes: (estado?: EstadoOrden) => datos(api.get<Orden[]>("/laboratorio/ordenes", { params: { estado } })),
  tomarMuestra: (id: number) => datos(api.post<Orden>(`/laboratorio/ordenes/${id}/tomar-muestra`)),
  resultado: (id: number, cuerpo: FormData) => datos(api.post<Orden>(`/laboratorio/ordenes/${id}/resultado`, cuerpo)),
  descargar: async (id: number, codigo: string) => {
    const { data } = await api.get<Blob>(`/laboratorio/ordenes/${id}/resultado/archivo`, { responseType: "blob" });
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(data);
    enlace.download = `${codigo}.${data.type === "image/jpeg" ? "jpg" : "pdf"}`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  },
};

export const facturacion = {
  pendientes: () => datos(api.get<PendienteFacturar[]>("/facturacion/pendientes")),
  liquidacion: (id: number) => datos(api.get<Liquidacion>(`/facturacion/atenciones/${id}/liquidacion`)),
  emitir: (id: number) => datos(api.post<Comprobante>(`/facturacion/atenciones/${id}/comprobante`)),
  comprobantes: () => datos(api.get<Comprobante[]>("/facturacion/comprobantes")),
  cuentas: () => datos(api.get<CuentaPorCobrar[]>("/facturacion/cuentas-por-cobrar")),
};

export interface FiltroTablero {
  desde: string;
  hasta: string;
  especialidades: number[];
  convenios: number[];
}

export const reportes = {
  // indexes: null repite el parámetro (a=1&a=2), el formato de listas que espera FastAPI.
  indicadores: (params: FiltroTablero) =>
    datos(api.get<TableroGerencial>("/reportes/indicadores", { params, paramsSerializer: { indexes: null } })),
};
