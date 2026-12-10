// Tipos espejo de los esquemas Pydantic de la API /api/v1.

export type Rol = "ADMISION" | "MEDICO" | "ENFERMERA" | "LABORATORIO" | "CAJA" | "GERENCIA" | "ADMINISTRADOR";
export type TipoDocumento = "DNI" | "CE" | "PASAPORTE";
export type EstadoCita = "CONFIRMADA" | "EN_ESPERA" | "ATENDIDA" | "CANCELADA" | "REPROGRAMADA" | "NO_ASISTIO";
export type EstadoTurno = "LIBRE" | "OCUPADO" | "PASADO" | "SIN_CONSULTORIO";
export type TipoDiagnostico = "PRINCIPAL" | "SECUNDARIO" | "PRESUNTIVO";
export type EstadoNotificacion = "PENDIENTE" | "ENVIADO" | "FALLIDO";

export interface MedicoResumen {
  id_medico: number;
  nombre_completo: string;
  especialidad: string;
  cmp: string;
}

export interface UsuarioSesion {
  id_usuario: number;
  username: string;
  email: string;
  rol: Rol;
  medico: MedicoResumen | null;
}

export interface TokenSalida {
  access_token: string;
  token_type: string;
  expira_en: number;
  usuario: UsuarioSesion;
}

export interface CuentasDemo {
  password: string;
  cuentas: { username: string; rol: Rol; descripcion: string }[];
}

export interface Convenio {
  id_convenio: number;
  codigo_convenio: string;
  nombre_institucion: string;
  tipo_convenio: string;
}

export interface Paciente {
  id_paciente: number;
  tipo_documento: TipoDocumento;
  numero_documento: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  edad: number;
  sexo: "M" | "F";
  telefono: string;
  email: string | null;
  direccion: string | null;
  id_convenio: number;
  convenio: Convenio | null;
  creado_en: string;
  alergias: string | null;
  antecedentes_medicos: string | null;
}

export interface PacienteDatos {
  tipo_documento: TipoDocumento;
  numero_documento: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  fecha_nacimiento: string;
  sexo: "M" | "F" | "";
  telefono: string;
  email: string;
  direccion: string;
  id_convenio: number | "";
}

export interface Especialidad {
  id_especialidad: number;
  nombre: string;
  medicos_activos: number;
}

export interface Medico {
  id_medico: number;
  cmp: string;
  nombres: string;
  apellidos: string;
  nombre_completo: string;
  id_especialidad: number;
  especialidad: string;
  activo: boolean;
}

export interface Consultorio {
  id_consultorio: number;
  numero: string;
  piso: number;
  descripcion: string | null;
}

export interface Turno {
  turno: "MAÑANA" | "TARDE";
  inicio: string;
  fin: string;
  estado: EstadoTurno;
  id_cita: number | null;
  id_consultorio_sugerido: number | null;
  consultorio_sugerido: string | null;
}

export interface MedicoDisponibilidad {
  id_medico: number;
  nombre_completo: string;
  cmp: string;
  especialidad: string;
  id_consultorio_habitual: number | null;
  consultorio_habitual: string | null;
  libres: number;
  ocupados: number;
  turnos: Turno[];
}

export interface Disponibilidad {
  fecha: string;
  id_especialidad: number;
  especialidad: string;
  duracion_minutos: number;
  atiende: boolean;
  mensaje: string | null;
  medicos: MedicoDisponibilidad[];
}

export interface TriajeBreve {
  presion_sistolica: number;
  presion_diastolica: number;
  temperatura: number;
  frecuencia_cardiaca: number;
  saturacion_oxigeno: number | null;
  registrado_en: string;
}

export interface Cita {
  id_cita: number;
  fecha_hora_inicio: string;
  fecha_hora_fin: string;
  estado: EstadoCita;
  motivo_cancelacion: string | null;
  hora_llegada: string | null;
  id_cita_origen: number | null;
  id_cita_nueva: number | null;
  canal_agendamiento: string;
  creado_en: string;
  paciente: {
    id_paciente: number;
    tipo_documento: TipoDocumento;
    numero_documento: string;
    nombre_completo: string;
    edad: number;
    sexo: "M" | "F";
    telefono: string;
    convenio: string | null;
    alergias: string | null;
  };
  medico: MedicoResumen;
  consultorio: Consultorio;
  atencion: {
    id_atencion: number;
    estado: string;
    anulado: boolean;
    triaje: TriajeBreve | null;
    alertas: string[];
  } | null;
}

export interface CopagoEstimado {
  codigo_servicio: string;
  nombre_servicio: string;
  id_convenio: number;
  convenio: string;
  tipo_convenio: string;
  precio: number;
  porcentaje_cobertura: number;
  copago_fijo: number;
  monto_cubierto: number;
  copago: number;
  tarifario_vigente: boolean;
}

export interface SignosVitales {
  presion_sistolica: number;
  presion_diastolica: number;
  temperatura: number;
  frecuencia_cardiaca: number;
  frecuencia_respiratoria: number | null;
  saturacion_oxigeno: number | null;
  peso: number;
  talla: number;
  observaciones: string | null;
}

export interface Triaje extends SignosVitales {
  id_triaje: number;
  id_atencion: number;
  imc: number;
  alertas: string[];
  id_enfermera: number;
  registrado_en: string;
}

export interface Diagnostico {
  codigo: string;
  descripcion: string;
  tipo: TipoDiagnostico;
}

export interface Prescripcion {
  id_prescripcion: number;
  medicamento: string;
  presentacion: string;
  frecuencia: string;
  duracion: string;
}

export interface AtencionResumen {
  id_atencion: number;
  id_paciente: number;
  id_cita: number | null;
  tipo_atencion: "CONSULTA_EXTERNA" | "TOPICO_URGENCIA";
  estado: "EN_CURSO" | "FINALIZADA";
  fecha: string;
  medico: MedicoResumen | null;
  anulado: boolean;
  motivo_anulacion: string | null;
  anulado_en: string | null;
}

export interface Atencion extends AtencionResumen {
  creado_en: string;
  inicio_consulta: string | null;
  finalizada_en: string | null;
  motivo_consulta: string | null;
  anamnesis: string | null;
  indicaciones: string | null;
  triaje: Triaje | null;
  diagnosticos: Diagnostico[];
  prescripciones: Prescripcion[];
  ordenes: OrdenDeAtencion[];
}

export interface HistoriaClinica {
  paciente: Paciente;
  total_atenciones: number;
  atenciones: Atencion[];
}

export interface AtencionEnCurso {
  id_atencion: number;
  tipo_atencion: string;
  creado_en: string;
  paciente: Paciente;
  triaje: Triaje | null;
}

export interface Cie10 {
  codigo: string;
  descripcion: string;
}

export interface FinalizarAtencion {
  motivo_consulta: string;
  anamnesis: string | null;
  indicaciones: string | null;
  diagnosticos: { codigo_cie10: string; tipo: TipoDiagnostico }[];
  prescripciones: Omit<Prescripcion, "id_prescripcion">[];
  ordenes: { codigo_servicio: string; indicaciones_clinicas: string | null }[];
  confirmar_alergias: boolean;
}

export interface RegistroAuditoria {
  id_auditoria: number;
  fecha_hora: string;
  id_usuario: number;
  username: string;
  rol: Rol;
  accion: "SELECT" | "INSERT" | "UPDATE" | "ANULAR" | "ACCESO_DENEGADO";
  nombre_tabla: string;
  id_registro_afectado: number;
  direccion_ip: string;
  datos_anteriores: Record<string, unknown> | null;
  datos_nuevos: Record<string, unknown> | null;
  motivo: string | null;
}

export interface Notificacion {
  id_notificacion: number;
  id_cita: number | null;
  tipo_evento: "RECORDATORIO_24H" | "CONFIRMACION_CITA" | "AVISO_RESULTADO";
  canal: "SMS" | "EMAIL" | "WHATSAPP";
  destinatario: string;
  mensaje: string;
  programado_para: string;
  estado: EstadoNotificacion;
  intentos: number;
  error_detalle: string | null;
  procesado_en: string | null;
  creado_en: string;
}

export type EstadoOrden = "SOLICITADO" | "EN_PROCESO" | "COMPLETADO" | "ANULADO";

export interface OrdenDeAtencion {
  id_orden: number;
  codigo_orden: string;
  examen: string;
  estado: EstadoOrden;
  informe_diagnostico: string | null;
}

export interface Examen {
  codigo_servicio: string;
  nombre_servicio: string;
  tipo_servicio: "LABORATORIO" | "IMAGENES";
}

export interface Orden {
  id_orden: number;
  codigo_orden: string;
  id_atencion: number;
  id_paciente: number;
  paciente: string;
  documento: string;
  medico: string;
  codigo_servicio: string;
  examen: string;
  tipo_servicio: string;
  indicaciones_clinicas: string | null;
  estado: EstadoOrden;
  fecha_solicitud: string;
  resultado: {
    informe_diagnostico: string;
    fecha_toma_muestra: string;
    fecha_resultado: string;
    horas_respuesta: number;
    dentro_de_plazo: boolean;
  } | null;
}

export interface PendienteFacturar {
  id_atencion: number;
  fecha: string;
  paciente: string;
  documento: string;
  medico: string;
  convenio: string;
}

export interface Liquidacion {
  id_atencion: number;
  fecha: string;
  paciente: string;
  documento: string;
  convenio: string;
  tipo_convenio: string;
  lineas: {
    codigo_servicio: string;
    servicio: string;
    precio_unitario: number;
    monto_cubierto: number;
    copago: number;
    tarifario_vigente: boolean;
  }[];
  monto_total: number;
  monto_cubierto: number;
  copago: number;
}

export interface Comprobante {
  id_factura: number;
  numero_comprobante: string;
  id_atencion: number;
  paciente: string;
  convenio: string;
  estado: string;
  fecha_emision: string;
  monto_total: number;
  monto_cubierto: number;
  copago: number;
}

export interface CuentaPorCobrar {
  id_convenio: number;
  convenio: string;
  comprobantes: number;
  monto_por_cobrar: number;
}

export interface TableroGerencial {
  filtros: { desde: string; hasta: string; especialidades: number[]; convenios: number[]; dias_con_atencion: number };
  resumen: {
    citas: number;
    citas_por_estado: Record<EstadoCita, number>;
    ocupacion_porcentaje: number | null;
    espera_promedio_minutos: number | null;
    inasistencia_porcentaje: number | null;
    facturado_total: number;
    comprobantes: number;
  };
  ocupacion: {
    id_consultorio: number;
    consultorio: string;
    piso: number;
    bloques_ocupados: number;
    bloques_disponibles: number;
    ocupacion_porcentaje: number | null;
  }[];
  especialidades: {
    id_especialidad: number;
    especialidad: string;
    citas: number;
    atendidas: number;
    inasistencias: number;
    citas_con_asistencia: number;
    inasistencia_porcentaje: number | null;
    atenciones_con_espera: number;
    espera_promedio_minutos: number | null;
  }[];
  ingresos: {
    id_convenio: number;
    convenio: string;
    tipo_convenio: string;
    comprobantes: number;
    monto_cubierto: number;
    copago: number;
    total: number;
  }[];
  generado_en: string;
  tiempo_calculo_ms: number;
}
