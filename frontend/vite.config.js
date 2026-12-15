import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const API = "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
    proxy: {
      "/generate": API,
      "/health": API,
      "/rate": API,
      "/me": API,
      "/auth": API,
    },
  },
});
