import axios, { AxiosError } from "axios";

const CLAVE_TOKEN = "sira.token";

// La sesión vive en sessionStorage: al cerrar la pestaña del equipo clínico se cierra la sesión.
export const sesion = {
  leer: () => sessionStorage.getItem(CLAVE_TOKEN),
  guardar: (token: string) => sessionStorage.setItem(CLAVE_TOKEN, token),
  borrar: () => sessionStorage.removeItem(CLAVE_TOKEN),
};

export const api = axios.create({ baseURL: "/api/v1", timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = sesion.leer();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (respuesta) => respuesta,
  (error: AxiosError) => {
    const url = error.config?.url ?? "";
    if (error.response?.status === 401 && !url.includes("/auth/login")) {
      sesion.borrar();
      window.dispatchEvent(new CustomEvent("sira:sesion-expirada"));
    }
    return Promise.reject(error);
  },
);

interface CuerpoError {
  detail?: string | { msg: string }[];
  [clave: string]: unknown;
}

export function datosError(error: unknown): CuerpoError {
  if (axios.isAxiosError(error)) return (error.response?.data as CuerpoError) ?? {};
  return {};
}

export function estadoHttp(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function mensajeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "No se pudo conectar con el servidor. Verifique que la API esté en ejecución.";
    const detalle = (error.response.data as CuerpoError | undefined)?.detail;
    if (typeof detalle === "string") return detalle;
    if (Array.isArray(detalle) && detalle[0]?.msg) return detalle[0].msg;
    return `Error ${error.response.status}`;
  }
  return error instanceof Error ? error.message : "Error inesperado";
}
