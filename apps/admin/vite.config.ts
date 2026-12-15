import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Console d'administration : application séparée de la boutique (apps/web), servie sur office.<domaine>.
export default defineConfig({
  envDir: path.resolve(__dirname, "../.."), // VITE_API_URL, VITE_SHOP_URL : même .env que la boutique
  plugins: [react(), tailwindcss()],
  // Port fixe : l'API n'accepte l'administration que depuis cette adresse (ADMIN_ORIGINS).
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@lumoo/core": path.resolve(__dirname, "../../packages/core/src/index.ts"),
    },
  },
});
