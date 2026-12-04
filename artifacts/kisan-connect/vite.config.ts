import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const root = path.resolve(import.meta.dirname, "../..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "");
  const api = `http://localhost:${env.PORT || 8080}`;
  return {
    envDir: root,
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy: { "/api": api } },
    preview: { port: 4173, proxy: { "/api": api } },
  };
});
