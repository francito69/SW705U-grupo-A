import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// En desarrollo, /api se redirige al backend FastAPI (uvicorn en el puerto 8000).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/salud": "http://127.0.0.1:8000",
      // Abre el portal en /paciente, igual que el servidor.
      "^/paciente/?$": { target: "http://127.0.0.1:8000", bypass: () => "/paciente/index.html" },
    },
  },
});
