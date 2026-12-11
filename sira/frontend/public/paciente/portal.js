"use strict";

const raiz = document.querySelector("#portal");
const RUTA = "/paciente";
const CLAVE_SESION = "sira.portal.token";
const PAGINAS = {
  inicio: "Inicio",
  reservar: "Reservar cita",
  citas: "Mis citas",
  resultados: "Resultados",
  historial: "Mi historial",
  recetas: "Recetas",
  perfil: "Mi perfil",
};
const ESTADOS = {
  CONFIRMADA: ["Confirmada", ""],
  EN_ESPERA: ["En espera", "amber"],
  ATENDIDA: ["Atendida", "gray"],
  CANCELADA: ["Cancelada", "gray"],
  REPROGRAMADA: ["Reprogramada", "gray"],
  NO_ASISTIO: ["No asistió", "gray"],
};
const DOCUMENTOS = { DNI: "DNI", CE: "Carné de extranjería", PASAPORTE: "Pasaporte" };
const PORTADAS = [
  {
    imagen: "/paciente/images/consulta-medica.webp",
    alt: "Profesional de salud durante una consulta",
    titulo: "Cuidamos de ti en cada etapa de tu vida.",
    texto: "Atención médica cercana para ti y tu familia.",
    boton: "Sacar una cita",
    destino: 'data-pagina="reservar"',
  },
  {
    imagen: "/paciente/images/atencion-paciente.webp",
    alt: "Profesional de salud atendiendo a una paciente",
    titulo: "Tu salud merece una atención cercana.",
    texto: "Encuentra el servicio que necesitas en Clínica San Rafael.",
    boton: "Ver servicios",
    destino: 'data-seccion="servicios"',
  },
];
const DIAS_BUSQUEDA = 7;

const reservaVacia = () => ({ paso: 1, especialidad: null, fecha: "", agenda: null, turno: null, cita: null });
const datosVacios = () => ({ perfil: null, especialidades: null, citas: null, atenciones: null });
const estado = {
  pagina: "inicio",
  formulario: "ingreso",
  portada: 0,
  ocupado: false,
  error: "",
  informe: null,
  demo: null,
  reserva: reservaVacia(),
  ...datosVacios(),
};

// ---------- Servidor ----------

const token = () => sessionStorage.getItem(CLAVE_SESION);

async function pedir(ruta, { metodo = "GET", cuerpo, archivo = false } = {}) {
  const cabeceras = {};
  if (token()) cabeceras.Authorization = `Bearer ${token()}`;
  if (cuerpo) cabeceras["Content-Type"] = "application/json";
  let respuesta;
  try {
    respuesta = await fetch(`/api/v1${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo && JSON.stringify(cuerpo) });
  } catch {
    throw new Error("No se pudo conectar con la clínica. Revisa tu conexión e inténtalo otra vez.");
  }
  if (respuesta.ok) return archivo ? respuesta.blob() : respuesta.json();
  const detalle = (await respuesta.json().catch(() => ({}))).detail;
  if (respuesta.status === 401 && token()) {
    cerrarSesion();
    throw new Error("Tu sesión terminó. Ingresa otra vez para continuar.");
  }
  throw Object.assign(new Error(typeof detalle === "string" ? detalle : "No se pudo completar la operación."), { codigo: respuesta.status });
}

async function abrirSesion(sesion) {
  if (sesion.usuario.rol !== "PACIENTE") throw new Error("Esta cuenta no es de un paciente.");
  sessionStorage.setItem(CLAVE_SESION, sesion.access_token);
  Object.assign(estado, datosVacios(), { formulario: "ingreso", error: "" });
  await cargar();
}

function cerrarSesion() {
  sessionStorage.removeItem(CLAVE_SESION);
  Object.assign(estado, datosVacios(), { reserva: reservaVacia(), informe: null, formulario: "ingreso" });
}

// Cada página pide solo lo que le falta; lo ya consultado se reutiliza.
const CARGAS = {
  reservar: ["especialidades"],
  citas: ["citas"],
  resultados: ["atenciones"],
  historial: ["atenciones"],
  recetas: ["atenciones"],
};
const RUTAS = { perfil: "/portal/perfil", especialidades: "/especialidades", citas: "/portal/mis-citas", atenciones: "/portal/atenciones" };

async function cargar() {
  if (!token()) {
    if (estado.pagina !== "inicio" && !estado.demo) estado.demo = await pedir("/auth/demo").catch(() => ({ pacientes: [] }));
    return;
  }
  const faltan = ["perfil", ...(CARGAS[estado.pagina] ?? [])].filter((clave) => !estado[clave]);
  const respuestas = await Promise.all(faltan.map((clave) => pedir(RUTAS[clave])));
  faltan.forEach((clave, i) => (estado[clave] = respuestas[i]));
}

// ---------- Textos ----------

const esc = (valor) =>
  String(valor ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dos = (n) => String(n).padStart(2, "0");
const aISO = (f) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
const aFecha = (iso) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
const hora = (iso) => iso.slice(11, 16);
const mesCorto = (iso) => aFecha(iso).toLocaleDateString("es-PE", { month: "short" }).replace(".", "").toLowerCase();
const fechaCorta = (iso) => `${dos(aFecha(iso).getDate())} ${mesCorto(iso)} ${aFecha(iso).getFullYear()}`;
const fechaLarga = (iso) => {
  const texto = aFecha(iso).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const iniciales = (nombre) => nombre.split(" ").slice(0, 2).map((p) => p[0]).join("");
const masDias = (dias) => {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return aISO(fecha);
};

// ---------- Vistas ----------

function cabecera() {
  const sesion = estado.perfil
    ? `<a class="patient" href="#perfil" data-pagina="perfil"><span class="avatar">${esc(iniciales(estado.perfil.nombre_completo))}</span><b>${esc(estado.perfil.nombre_completo)}</b></a><button class="btn sm" id="salir" data-accion="salir">Salir</button>`
    : token() || estado.pagina !== "inicio"
      ? ""
      : `<button class="btn sm" id="ingresar" data-pagina="citas">Ingresar</button>`;
  return `<header class="top"><a class="brand" href="${RUTA}" data-pagina="inicio" aria-label="SIRA · Clínica San Rafael"><img src="/logo-sira-rojo.png" alt="SIRA"></a><div class="sesion">${sesion}</div></header>`;
}

function menu() {
  const enlaces = Object.entries(PAGINAS).map(
    ([clave, texto]) =>
      `<a href="${direccion(clave)}" id="nav-${clave}" class="nav ${estado.pagina === clave ? "active" : ""}" ${estado.pagina === clave ? 'aria-current="page"' : ""} data-pagina="${clave}">${texto}</a>`,
  );
  return `<aside class="side">${enlaces.join("")}<div class="sidefoot">Ayuda<br><b>(01) 555 0180</b></div></aside>`;
}

const titulo = (accion = "") => `<div class="welcome"><h1>${PAGINAS[estado.pagina]}</h1>${accion}</div>`;
const vacio = (texto, accion = "") => `<div class="empty">${texto}${accion}</div>`;
const etiqueta = (clave) => `<span class="tag ${(ESTADOS[clave] ?? ["", "gray"])[1]}">${(ESTADOS[clave] ?? [clave])[0]}</span>`;
const mensajeError = () => (estado.error ? `<div class="notice" role="alert">${esc(estado.error)}</div>` : "");
const fila = (nombre, valor) => `<div class="summaryrow"><span>${nombre}</span><b>${esc(valor)}</b></div>`;

function portada() {
  const actual = PORTADAS[estado.portada];
  const puntos = PORTADAS.map(
    (_, i) =>
      `<button class="carousel-dot ${i === estado.portada ? "active" : ""}" id="portada-${i}" data-portada="${i}" aria-label="Mostrar foto ${i + 1}" aria-current="${i === estado.portada}"></button>`,
  );
  return `<section class="landing-hero" aria-label="Clínica San Rafael">
    <figure class="landing-image"><img src="${actual.imagen}" alt="${actual.alt}"></figure>
    <div class="landing-copy"><p class="landing-eyebrow">CLÍNICA SAN RAFAEL · SAN BORJA</p><h1>${actual.titulo}</h1><p class="landing-description">${actual.texto}</p><button class="btn primary landing-cta" id="portada-boton" ${actual.destino}>${actual.boton}<span aria-hidden="true">→</span></button></div>
    <button class="carousel-arrow carousel-prev" id="portada-anterior" data-portada="anterior" aria-label="Foto anterior">‹</button><button class="carousel-arrow carousel-next" id="portada-siguiente" data-portada="siguiente" aria-label="Foto siguiente">›</button>
    <div class="carousel-controls"><div class="carousel-dots">${puntos.join("")}</div></div>
  </section>`;
}

function inicio() {
  const servicio = (pagina, nombre, texto) =>
    `<button data-pagina="${pagina}"><span><b>${nombre}</b><small>${texto}</small></span><span class="service-arrow">→</span></button>`;
  return `${portada()}
  <section class="landing-actions"><h2>¿Qué quieres hacer hoy?</h2><button class="action-link primary-action" data-pagina="reservar">Sacar una cita <span>→</span></button><button class="action-link" data-seccion="servicios">Servicios</button><button class="action-link" data-pagina="resultados">Mis resultados</button><button class="action-link" data-pagina="historial">Mi historial</button></section>
  <section class="landing-services" id="servicios"><div class="section-heading"><h2>Atención para cuidar de ti y tu familia.</h2></div><div class="service-row">${servicio("reservar", "Agenda tu cita", "Elige especialidad y horario")}${servicio("resultados", "Revisa tus resultados", "Consulta tus informes")}${servicio("historial", "Consulta tu historial", "Revisa tus atenciones")}</div></section>
  <section class="doctor-feature"><div class="doctor-feature-photo"><img src="/paciente/images/doctora-recorte.webp" alt="Médica de Clínica San Rafael" loading="lazy"></div><div class="doctor-feature-copy"><p class="landing-eyebrow">ATENCIÓN MÉDICA</p><h2>Atención de confianza, cerca de ti.</h2><p>Encuentra la especialidad que necesitas y reserva tu consulta.</p><button class="btn primary landing-cta" data-pagina="reservar">Sacar una cita <span aria-hidden="true">→</span></button></div></section>`;
}

const campo = (nombre, texto, atributos) =>
  `<div class="profilefield"><label for="${nombre}">${texto}</label><input class="field" id="${nombre}" name="${nombre}" ${atributos}></div>`;
const campoDocumento = () =>
  `<div class="profilefield"><label for="tipo_documento">Tipo de documento</label><select class="field" id="tipo_documento" name="tipo_documento">${Object.entries(DOCUMENTOS)
    .map(([clave, texto]) => `<option value="${clave}">${texto}</option>`)
    .join("")}</select></div>${campo("numero_documento", "Número de documento", 'required maxlength="12" autocomplete="username"')}`;

function ingreso() {
  const nuevo = estado.formulario === "acceso";
  const demo = estado.demo?.pacientes ?? [];
  const campos = nuevo
    ? `${campoDocumento()}${campo("fecha_nacimiento", "Fecha de nacimiento", `type="date" max="${masDias(0)}" required`)}${campo("telefono", "Celular registrado en la clínica", 'type="tel" inputmode="numeric" required')}${campo("password", "Crea una contraseña (mínimo 8 caracteres)", 'type="password" minlength="8" maxlength="72" autocomplete="new-password" required')}`
    : `${campoDocumento()}${campo("password", "Contraseña", 'type="password" maxlength="72" autocomplete="current-password" required')}`;
  return `<form class="card acceso" id="${nuevo ? "form-acceso" : "form-ingreso"}">
    <div class="cardhead"><div><h2>${nuevo ? "Crea tu acceso" : "Ingresa a tu portal"}</h2><small class="muted">${nuevo ? "Para pacientes ya registrados en la clínica" : "Reserva citas y revisa tu información de salud"}</small></div></div>
    ${mensajeError()}<div class="acceso-campos">${campos}</div>
    <button class="btn primary" id="enviar" ${estado.ocupado ? "disabled" : ""}>${estado.ocupado ? "Un momento…" : nuevo ? "Crear acceso e ingresar" : "Ingresar"}</button>
    <button class="btn ghost" type="button" id="alternar" data-accion="alternar">${nuevo ? "Ya tengo contraseña" : "Es mi primera vez: crear acceso"}</button>
    <p class="muted small">¿Aún no eres paciente? Regístrate en admisión o llama al (01)&nbsp;555&nbsp;0180.</p>
    ${!nuevo && demo.length ? `<div class="acceso-demo"><small class="muted">Pacientes de demostración</small>${demo.map((p) => `<button class="btn sm" type="button" data-demo="${esc(p.numero_documento)}">${esc(p.nombre)}</button>`).join("")}</div>` : ""}
  </form>`;
}

function pasos() {
  const { paso } = estado.reserva;
  return `<div class="stephead">${["Especialidad", "Horario", "Confirmación"]
    .map((texto, i) => `<div class="step ${paso === i + 1 ? "on" : paso > i + 1 ? "done" : ""}">${paso > i + 1 ? "✓" : i + 1} · ${texto}</div>`)
    .join("")}</div>`;
}

function pasoEspecialidad() {
  const { especialidad } = estado.reserva;
  const opciones = estado.especialidades
    .filter((e) => e.medicos_activos > 0)
    .map(
      (e) =>
        `<button class="card opcion ${especialidad?.id_especialidad === e.id_especialidad ? "elegida" : ""}" id="esp-${e.id_especialidad}" aria-pressed="${especialidad?.id_especialidad === e.id_especialidad}" data-especialidad="${e.id_especialidad}"><b>${esc(e.nombre)}</b></button>`,
    );
  return `<div class="cardhead"><h2>¿Qué especialidad necesitas?</h2></div><div class="grid three">${opciones.join("")}</div><div class="pie"><button class="btn primary" id="continuar" data-accion="horarios" ${especialidad && !estado.ocupado ? "" : "disabled"}>${estado.ocupado ? "Buscando turnos…" : "Continuar →"}</button></div>`;
}

function turnosDeMedico(medico) {
  const { turno, especialidad } = estado.reserva;
  const turnos = medico.turnos.map((t) => {
    const elegido = turno?.id_medico === medico.id_medico && turno.inicio === t.inicio;
    return `<button class="slot ${t.libre ? "" : "busy"} ${elegido ? "sel" : ""}" id="turno-${medico.id_medico}-${hora(t.inicio)}" ${t.libre ? "" : "disabled"} aria-pressed="${elegido}" data-medico="${medico.id_medico}" data-turno="${t.inicio}">${t.libre ? "" : "Ocupado · "}${hora(t.inicio)}</button>`;
  });
  return `<div class="section"><div class="doctor"><span class="docavatar">${esc(iniciales(medico.nombre_completo))}</span><span><b>${esc(medico.nombre_completo)}</b><small>${esc(especialidad.nombre)} · CMP ${esc(medico.cmp)}</small></span></div><div class="slots">${turnos.join("") || '<small class="muted">Sin turnos disponibles en esta fecha</small>'}</div></div>`;
}

function turnos() {
  const { fecha, agenda } = estado.reserva;
  if (estado.error) return mensajeError();
  if (!agenda) return `<p class="muted section">${fecha ? "Buscando turnos…" : "Elige una fecha para ver los turnos."}</p>`;
  if (agenda.mensaje) return `<div class="notice section">${esc(agenda.mensaje)}. Elige otra fecha.</div>`;
  return agenda.medicos.map(turnosDeMedico).join("");
}

function pasoHorario() {
  const { especialidad, fecha, turno } = estado.reserva;
  return `<div class="cardhead"><div><h2>Elige fecha y horario</h2><small class="muted">${esc(especialidad.nombre)} · Atención presencial</small></div><button class="btn sm" id="volver" data-accion="paso" data-paso="1">← Cambiar especialidad</button></div><div class="filterrow"><label for="fecha">Fecha de atención</label><input id="fecha" class="field" type="date" min="${masDias(0)}" max="${masDias(90)}" value="${esc(fecha)}"></div><div id="turnos" aria-live="polite">${turnos()}</div><div class="pie"><button class="btn primary" id="revisar" data-accion="paso" data-paso="3" ${turno ? "" : "disabled"}>Revisar cita →</button></div>`;
}

function pasoConfirmacion() {
  const { especialidad, turno } = estado.reserva;
  return `<div class="cardhead"><div><h2>Revisa tu cita</h2><small class="muted">Confirma que los datos estén correctos</small></div></div><div>${fila("Paciente", estado.perfil.nombre_completo)}${fila("Especialidad", especialidad.nombre)}${fila("Profesional", turno.medico)}${fila("Fecha y hora", `${fechaLarga(turno.inicio)} · ${hora(turno.inicio)}`)}${fila("Modalidad", "Presencial · San Borja")}</div><div class="pie separado"><button class="btn" id="volver" data-accion="paso" data-paso="2">← Volver</button><button class="btn primary" id="confirmar" data-accion="confirmar" ${estado.ocupado ? "disabled" : ""}>${estado.ocupado ? "Reservando…" : "Confirmar cita"}</button></div>`;
}

function citaConfirmada() {
  const { cita } = estado.reserva;
  return `<div class="cardhead"><div><h2>Tu cita está confirmada</h2><small class="muted">Código de cita ${cita.id_cita}</small></div>${etiqueta(cita.estado)}</div><div>${fila("Paciente", estado.perfil.nombre_completo)}${fila("Especialidad", cita.especialidad)}${fila("Profesional", cita.medico)}${fila("Fecha y hora", `${fechaLarga(cita.fecha_hora_inicio)} · ${hora(cita.fecha_hora_inicio)}`)}${fila("Lugar", `Consultorio ${cita.consultorio} · Piso ${cita.piso} · San Borja`)}</div><p class="muted small section">Enviaremos la confirmación por SMS al ${esc(estado.perfil.telefono)}. El día de tu cita, acércate primero a admisión con tu documento.</p><div class="pie separado"><button class="btn" id="otra" data-accion="otra">Reservar otra cita</button><button class="btn primary" id="ver-citas" data-pagina="citas">Ver mis citas →</button></div>`;
}

function reservar() {
  const { paso } = estado.reserva;
  const vista = { 1: pasoEspecialidad, 2: pasoHorario, 3: pasoConfirmacion, 4: citaConfirmada }[paso];
  return `${titulo()}<div class="card fija">${pasos()}${vista()}</div>`;
}

function cita(c) {
  return `<div class="appointment"><div class="datebox"><b>${aFecha(c.fecha_hora_inicio).getDate()}</b><small>${mesCorto(c.fecha_hora_inicio)}</small></div><div class="apptinfo"><b>${esc(c.especialidad)} ${etiqueta(c.estado)}</b><small>${esc(c.medico)} · ${hora(c.fecha_hora_inicio)} · Consultorio ${esc(c.consultorio)}</small></div>${c.cancelable ? `<button class="btn sm danger" id="cancelar-${c.id_cita}" data-accion="cancelar" data-id="${c.id_cita}" ${estado.ocupado ? "disabled" : ""}>Cancelar</button>` : ""}</div>`;
}

function citas() {
  const esProxima = (c) => c.cancelable || (c.estado === "EN_ESPERA" && c.fecha_hora_inicio.slice(0, 10) === masDias(0));
  const proximas = estado.citas.filter(esProxima).reverse();
  const anteriores = estado.citas.filter((c) => !esProxima(c));
  return `${titulo('<button class="btn primary" data-pagina="reservar">＋ Reservar cita</button>')}<div class="card fija"><div class="cardhead"><h2>Próximas citas</h2><span class="tag">${proximas.length} ${proximas.length === 1 ? "próxima" : "próximas"}</span></div><div class="lista">${proximas.map(cita).join("") || vacio("Aún no tienes citas próximas.")}</div></div><p class="muted small section">Para cambiar de horario, cancela la cita y reserva otra.</p>${anteriores.length ? `<div class="card fija section"><div class="cardhead"><h2>Citas anteriores</h2></div><div class="lista">${anteriores.map(cita).join("")}</div></div>` : ""}`;
}

function resultados() {
  const lista = estado.atenciones.flatMap((a) => a.resultados.map((r) => ({ ...r, medico: a.medico })));
  const tarjetas = lista.map((r) => {
    const abierto = estado.informe === r.id_orden;
    return `<div class="result"><span class="resultico">${r.tipo === "LABORATORIO" ? "LAB" : "IMG"}</span><div class="resultbody"><b>${esc(r.examen)}</b><small>${r.tipo === "LABORATORIO" ? "Laboratorio" : "Imágenes"} · ${fechaCorta(r.fecha)} · ${esc(r.medico)}</small>${abierto ? `<p class="informe">${esc(r.informe)}</p><button class="btn sm" id="archivo-${r.id_orden}" data-accion="archivo" data-id="${r.id_orden}">Descargar archivo</button>` : ""}</div><span class="tag">Disponible</span><button class="btn sm" id="informe-${r.id_orden}" aria-expanded="${abierto}" data-accion="informe" data-id="${r.id_orden}">${abierto ? "Ocultar" : "Ver informe"}</button></div>`;
  });
  return `${titulo()}<div class="card fija"><div class="cardhead"><h2>Mis resultados</h2><span class="tag">${lista.length} ${lista.length === 1 ? "disponible" : "disponibles"}</span></div>${tarjetas.join("") || vacio("Aún no hay resultados disponibles.")}</div><section class="card section"><h2>¿Tienes dudas sobre un resultado?</h2><p class="muted" style="margin:8px 0 13px">Agenda una consulta para revisar tus resultados con un profesional de salud.</p><button class="btn primary" data-pagina="reservar">Agendar consulta</button></section>`;
}

function historial() {
  const atenciones = estado.atenciones.map(
    (a) =>
      `<div class="timelineitem"><small>${fechaCorta(a.fecha)}</small><b>${esc(a.especialidad)}</b><small>${esc(a.medico)}</small><p class="detalle">${esc(a.motivo)}</p>${a.diagnosticos.length ? `<p class="detalle"><strong>Diagnóstico:</strong> ${esc(a.diagnosticos.join("; "))}</p>` : ""}${a.indicaciones ? `<p class="detalle"><strong>Indicaciones:</strong> ${esc(a.indicaciones)}</p>` : ""}</div>`,
  );
  return `${titulo()}<div class="grid two"><section class="card"><div class="cardhead"><h2>Atenciones recientes</h2></div>${atenciones.length ? `<div class="timeline">${atenciones.join("")}</div>` : vacio("Aún no tienes atenciones registradas.")}</section><section class="card arriba"><div class="cardhead"><h2>Información de salud</h2></div>${fila("Alergias declaradas", estado.perfil.alergias ?? "No registradas")}${fila("Tipo de cobertura", estado.perfil.convenio ?? "Paciente particular")}<p class="muted small" style="margin-top:14px">Si esta información requiere actualización, comunícate con admisión.</p></section></div>`;
}

function recetas() {
  const tarjetas = estado.atenciones.flatMap((a) =>
    a.recetas.map(
      (r) =>
        `<article class="card"><div class="cardhead"><span class="tag">Receta · ${fechaCorta(a.fecha)}</span><span style="font-size:21px;color:var(--red)">℞</span></div><h2>${esc(r.medicamento)}</h2><p style="margin:8px 0">${esc(r.presentacion)} · ${esc(r.frecuencia)} · ${esc(r.duracion)}</p><small class="muted">Indicado por ${esc(a.medico)}</small></article>`,
    ),
  );
  return `${titulo()}${tarjetas.length ? `<div class="grid parejas">${tarjetas.join("")}</div>` : `<div class="card">${vacio("No hay recetas registradas.")}</div>`}<p class="muted small section">Sigue siempre las indicaciones del profesional que te atendió. No modifiques tu tratamiento sin consultarlo.</p>`;
}

function perfil() {
  const p = estado.perfil;
  return `${titulo()}<form class="card fija" id="form-perfil"><div class="cardhead"><div><h2>Datos personales</h2><small class="muted">Puedes actualizar tus datos de contacto</small></div><span class="tag gray">${esc(p.tipo_documento)} · ${esc(p.numero_documento)}</span></div>${mensajeError()}<div class="profilegrid">${campo("nombre", "Nombres y apellidos", `value="${esc(p.nombre_completo)}" disabled`)}${campo("nacimiento", "Fecha de nacimiento", `type="date" value="${esc(p.fecha_nacimiento)}" disabled`)}${campo("email", "Correo electrónico", `type="email" value="${esc(p.email)}"`)}${campo("telefono", "Teléfono celular", `type="tel" inputmode="numeric" value="${esc(p.telefono)}" required`)}${campo("direccion", "Dirección", `maxlength="200" value="${esc(p.direccion)}"`)}${campo("convenio", "Seguro / convenio", `value="${esc(p.convenio)}" disabled`)}</div><div class="pie"><button class="btn primary" id="guardar" ${estado.ocupado ? "disabled" : ""}>Guardar cambios</button></div></form><section class="card section"><h2>Privacidad y seguridad</h2><p class="muted" style="margin:8px 0">Tus datos de salud son información sensible. Cierra tu sesión si usas un equipo compartido.</p><button class="btn" data-accion="salir">Cerrar sesión</button></section>`;
}

const VISTAS = { reservar, citas, resultados, historial, recetas, perfil };

function contenido() {
  const listo = ["perfil", ...(CARGAS[estado.pagina] ?? [])].every((clave) => estado[clave]);
  if (listo) return VISTAS[estado.pagina]();
  return `${titulo()}<div class="card">${estado.error ? `${mensajeError()}<button class="btn" id="reintentar" data-accion="reintentar">Reintentar</button>` : vacio("Cargando tu información…")}</div>`;
}

// Al volver a dibujar la misma página se conserva el foco del teclado y no se repiten las animaciones.
let dibujada = "";
function pintar() {
  const vista = `${estado.pagina}-${Boolean(token())}`;
  const foco = document.activeElement?.id;
  const cuerpo =
    estado.pagina === "inicio"
      ? `<main class="landing-main">${inicio()}</main>`
      : token()
        ? `<div class="layout">${menu()}<main>${contenido()}</main></div>`
        : `<main class="acceso-main">${ingreso()}</main>`;
  raiz.innerHTML = `<div class="shell ${vista === dibujada ? "quieta" : ""}">${cabecera()}${cuerpo}</div>`;
  document.title = `${PAGINAS[estado.pagina]} · Portal del paciente · Clínica San Rafael`;
  dibujada = vista;
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

let temporizador;
const quitarAviso = () => document.querySelector(".toast")?.remove();

function avisar(texto) {
  quitarAviso();
  document.body.insertAdjacentHTML("beforeend", `<div class="toast" role="status">${esc(texto)}</div>`);
  clearTimeout(temporizador);
  temporizador = setTimeout(quitarAviso, 4000);
}

// ---------- Acciones ----------

async function mostrar() {
  pintar();
  const pagina = estado.pagina;
  try {
    await cargar();
  } catch (e) {
    estado.error = e.message;
  }
  if (pagina === estado.pagina) pintar();
}

// El inicio es /paciente, sin nada más; las demás páginas agregan su nombre, por ejemplo /paciente#citas.
const direccion = (pagina) => (pagina === "inicio" ? RUTA : `${RUTA}#${pagina}`);

function irA(pagina) {
  if (pagina === "reservar" && estado.reserva.paso === 4) estado.reserva = reservaVacia();
  if (location.pathname + location.hash !== direccion(pagina)) history.pushState(null, "", direccion(pagina));
  abrirPagina();
}

function abrirPagina() {
  const pagina = location.hash.slice(1);
  Object.assign(estado, { pagina: PAGINAS[pagina] ? pagina : "inicio", error: "", informe: null });
  // Las citas pueden cambiar en admisión, así que se consultan cada vez que se abren.
  if (estado.pagina === "citas") estado.citas = null;
  quitarAviso();
  window.scrollTo(0, 0);
  mostrar();
}

// Ejecuta una operación con los botones bloqueados y muestra el error si falla.
async function ejecutar(operacion) {
  if (estado.ocupado) return;
  Object.assign(estado, { ocupado: true, error: "" });
  pintar();
  try {
    await operacion();
  } catch (e) {
    estado.error = e.message;
  }
  estado.ocupado = false;
  pintar();
  if (estado.error && !raiz.querySelector("[role=alert]")) avisar(estado.error);
}

const consultarTurnos = (fecha) =>
  pedir(`/portal/disponibilidad?fecha=${fecha}&id_especialidad=${estado.reserva.especialidad.id_especialidad}`);
const hayTurnos = (agenda) => agenda.medicos.some((m) => m.turnos.some((t) => t.libre));

async function buscarPrimerDia() {
  const { reserva } = estado;
  for (let dia = 0; dia < DIAS_BUSQUEDA; dia++) {
    const fecha = masDias(dia);
    const agenda = await consultarTurnos(fecha);
    Object.assign(reserva, { fecha, agenda, turno: null });
    if (hayTurnos(agenda)) break;
  }
  reserva.paso = 2;
}

// Solo se redibujan los turnos, para no interrumpir a quien escribe la fecha con el teclado.
function pintarTurnos() {
  document.getElementById("turnos").innerHTML = turnos();
  document.getElementById("revisar").disabled = !estado.reserva.turno;
}

async function cambiarFecha(fecha) {
  const { reserva } = estado;
  Object.assign(reserva, { fecha, agenda: null, turno: null });
  estado.error = "";
  pintarTurnos();
  if (!fecha) return;
  let error = "";
  const agenda = await consultarTurnos(fecha).catch((e) => {
    error = e.message;
    return null;
  });
  if (reserva.fecha !== fecha || reserva.paso !== 2) return;
  reserva.agenda = agenda;
  estado.error = error;
  if (token() && document.getElementById("turnos")) pintarTurnos();
  else pintar();
}

async function confirmar() {
  const { reserva } = estado;
  try {
    reserva.cita = await pedir("/portal/citas", {
      metodo: "POST",
      cuerpo: { id_medico: reserva.turno.id_medico, fecha_hora_inicio: reserva.turno.inicio },
    });
    reserva.paso = 4;
    estado.citas = null;
    quitarAviso();
  } catch (e) {
    // Si otra persona ganó el turno, se vuelve a los horarios ya actualizados.
    if (e.codigo !== 409 && e.codigo !== 422) throw e;
    Object.assign(reserva, { paso: 2, turno: null, agenda: await consultarTurnos(reserva.fecha) });
    avisar(e.message);
  }
}

async function descargar(id) {
  const archivo = await pedir(`/portal/resultados/${id}/archivo`, { archivo: true });
  const direccion = URL.createObjectURL(archivo);
  const extension = archivo.type === "application/pdf" ? "pdf" : "jpg";
  const enlace = Object.assign(document.createElement("a"), { href: direccion, download: `resultado-${id}.${extension}` });
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(direccion), 1000);
}

async function ingresar(tipo, numero, password) {
  const username = `${tipo}.${numero.trim()}`.toLowerCase();
  const sesion = await pedir("/auth/login", { metodo: "POST", cuerpo: { username, password } }).catch((e) => {
    throw e.codigo === 401 ? new Error("Documento o contraseña incorrectos.") : e;
  });
  await abrirSesion(sesion);
}

const ACCIONES = {
  alternar() {
    Object.assign(estado, { formulario: estado.formulario === "acceso" ? "ingreso" : "acceso", error: "" });
    pintar();
  },
  // Vuelve al ingreso de SIRA; antes borra los datos de la pantalla por si se presiona "atrás".
  salir() {
    cerrarSesion();
    pintar();
    location.assign("/");
  },
  reintentar() {
    estado.error = "";
    mostrar();
  },
  horarios: () => ejecutar(buscarPrimerDia),
  paso(boton) {
    estado.error = "";
    estado.reserva.paso = Number(boton.dataset.paso);
    pintar();
  },
  confirmar: () => ejecutar(confirmar),
  otra() {
    estado.reserva = reservaVacia();
    pintar();
  },
  cancelar(boton) {
    const c = estado.citas.find((x) => x.id_cita === Number(boton.dataset.id));
    if (!confirm(`¿Cancelar la cita de ${c.especialidad} del ${fechaCorta(c.fecha_hora_inicio)} a las ${hora(c.fecha_hora_inicio)}?`)) return;
    ejecutar(async () => {
      Object.assign(c, await pedir(`/portal/citas/${c.id_cita}/cancelar`, { metodo: "POST" }));
      avisar("Cita cancelada. El horario quedó libre.");
    });
  },
  informe(boton) {
    const id = Number(boton.dataset.id);
    estado.informe = estado.informe === id ? null : id;
    pintar();
  },
  archivo: (boton) => descargar(boton.dataset.id).catch((e) => avisar(e.message)),
};

function moverPortada(destino) {
  const total = PORTADAS.length;
  const pasosPortada = { siguiente: estado.portada + 1, anterior: estado.portada + total - 1 };
  estado.portada = (pasosPortada[destino] ?? Number(destino)) % total;
  const foco = document.activeElement?.id;
  document.querySelector(".landing-hero").outerHTML = portada();
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

raiz.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-pagina],[data-seccion],[data-portada],[data-especialidad],[data-turno],[data-demo],[data-accion]");
  if (!boton) return;
  const { pagina, seccion, portada: destino, especialidad, turno, medico, demo, accion } = boton.dataset;
  if (pagina) {
    evento.preventDefault();
    irA(pagina);
  } else if (seccion) {
    document.getElementById(seccion)?.scrollIntoView({ behavior: "smooth" });
  } else if (destino) {
    moverPortada(destino);
  } else if (especialidad) {
    estado.reserva.especialidad = estado.especialidades.find((e) => e.id_especialidad === Number(especialidad));
    pintar();
  } else if (turno) {
    const elegido = estado.reserva.agenda.medicos.find((m) => m.id_medico === Number(medico));
    estado.reserva.turno = { id_medico: elegido.id_medico, medico: elegido.nombre_completo, inicio: turno };
    pintar();
  } else if (demo) {
    ejecutar(() => ingresar("DNI", demo, estado.demo.password));
  } else {
    ACCIONES[accion](boton);
  }
});

raiz.addEventListener("change", (evento) => {
  if (evento.target.id === "fecha") cambiarFecha(evento.target.value);
});

raiz.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const datos = Object.fromEntries(new FormData(evento.target));
  if (evento.target.id === "form-ingreso") {
    ejecutarFormulario(evento.target, () => ingresar(datos.tipo_documento, datos.numero_documento, datos.password));
  } else if (evento.target.id === "form-acceso") {
    ejecutarFormulario(evento.target, async () => abrirSesion(await pedir("/portal/acceso", { metodo: "POST", cuerpo: datos })));
  } else {
    ejecutarFormulario(evento.target, async () => {
      estado.perfil = await pedir("/portal/perfil", { metodo: "PUT", cuerpo: datos });
      avisar("Tus datos de contacto se actualizaron.");
    });
  }
});

// Lo escrito se conserva mientras responde el servidor y, si lo rechaza, para corregirlo.
async function ejecutarFormulario({ id }, operacion) {
  const escrito = Object.entries(Object.fromEntries(new FormData(document.getElementById(id))));
  const restaurar = () => escrito.forEach(([nombre, valor]) => (document.getElementById(nombre).value = valor));
  const espera = ejecutar(operacion);
  restaurar();
  await espera;
  if (estado.error && document.getElementById(id)) restaurar();
}

window.addEventListener("hashchange", abrirPagina);
setInterval(() => {
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (estado.pagina === "inicio" && document.visibilityState === "visible" && !quieto) moverPortada("siguiente");
}, 7000);

localStorage.removeItem("sira_portal_demo");
// Los enlaces antiguos a /paciente/index.html quedan con la dirección corta.
history.replaceState(null, "", direccion(PAGINAS[location.hash.slice(1)] ? location.hash.slice(1) : "inicio"));
abrirPagina();
