import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(fileURLToPath(new URL(".", import.meta.url)), "src") },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:4000",
    },
    watch: {
      // The file-edit tool stages atomic writes in transient `<name>.tmpdir` folders
      // inside the source tree. Windows locks those files briefly; watching them makes
      // chokidar emit EBUSY and kills the dev server. They never contain source to serve.
      ignored: ["**/*.tmpdir/**", "**/.*.tmpdir/**"],
    },
  },
  build: {
    outDir: "dist",
  },
});