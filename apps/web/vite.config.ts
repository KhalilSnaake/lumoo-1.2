import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  // L'app a été déplacée dans apps/web ; on garde le chargement du .env depuis
  // la racine du monorepo (emplacement historique des variables VITE_*).
  envDir: path.resolve(__dirname, "../.."),
  // Découpage normal de Vite (plus de « fichier unique ») : fichiers nommés par empreinte,
  // gardés en cache par le navigateur, et fenêtres lourdes (admin…) chargées à la demande.
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@lumoo/core": path.resolve(__dirname, "../../packages/core/src/index.ts"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // React à part : il change rarement, le téléphone le garde en cache d'une version
        // du site à l'autre et ne retélécharge que le code Lumoo.
        manualChunks(id) {
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
        },
      },
    },
  },
});
