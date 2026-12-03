import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAvisos } from "../../components/Avisos";
import { mensajeError } from "../../services/api";

// Ejecuta una operación, avisa el resultado y refresca las consultas en pantalla.
export function useAccion<T>(operacion: (dato: T) => Promise<unknown>, exito: string, despues?: () => void) {
  const avisos = useAvisos();
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: operacion,
    onSuccess: () => {
      avisos.exito(exito);
      consultas.invalidateQueries();
      despues?.();
    },
    onError: (e) => avisos.error("No se pudo completar", mensajeError(e)),
  });
}
