import { copyFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Flask reads the finished page from templates/, so it can add each page's title and text for search engines
const toFlask = {
  name: "to-flask",
  apply: "build",
  // The 27 MB AI engine comes from its CDN, and only for students who turn AI on
  generateBundle(_, files) { for (const name in files) if (name.endsWith(".wasm")) delete files[name]; },
  writeBundle: () => copyFileSync("../static/app/index.html", "../templates/app.html"),
};

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/static/app/" : "/",
  plugins: [react(), tailwindcss(), toFlask],
  worker: { format: "es" },
  build: { outDir: "../static/app", emptyOutDir: true, chunkSizeWarningLimit: 900 },
  server: { proxy: { "/api": "http://localhost:5000", "/static": "http://localhost:5000" } },
}));
