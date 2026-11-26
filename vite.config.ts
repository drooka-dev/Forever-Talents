import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Tauri attend un port fixe et ne doit pas surveiller src-tauri.
// PAGES_BASE sert au déploiement GitHub Pages, publié sous /Forever-Talents/.
export default defineConfig({
  base: process.env.PAGES_BASE ?? "/",
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
