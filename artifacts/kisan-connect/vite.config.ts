import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

const root = path.resolve(import.meta.dirname, "../..");

/** Development only: prints the weather card's location notes in this terminal. */
const locationNotes: Plugin = {
  name: "kc-location-notes",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/__kc-location", (req, res) => {
      let body = "";
      req.on("data", (chunk) => (body = (body + chunk).slice(0, 300)));
      req.on("end", () => {
        server.config.logger.info(`[location] ${body.replace(/[^\x20-\x7e]/g, " ")}`, { timestamp: true });
        res.statusCode = 204;
        res.end();
      });
    });
  },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "");
  const api = `http://localhost:${env.PORT || 8080}`;
  // "vite --mode https" serves with the self-signed certificate kept in .data/cert.
  const certificate = (name: string) => path.join(root, ".data/cert", name);
  const secure = mode === "https";
  if (secure && !existsSync(certificate("key.pem"))) throw new Error("No certificate in .data/cert (see README).");
  const https = secure ? { key: readFileSync(certificate("key.pem")), cert: readFileSync(certificate("cert.pem")) } : undefined;
  return {
    envDir: root,
    plugins: [react(), tailwindcss(), locationNotes],
    server: { port: 5173, proxy: { "/api": api }, https },
    preview: { port: 4173, proxy: { "/api": api } },
  };
});
