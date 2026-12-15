import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initCore, type AsyncStorageLike } from "@lumoo/core";
// Polices auto-hébergées (font-display: swap) : Manrope pour l'interface, Playfair Display pour
// les titres de la bannière.
import "@fontsource-variable/manrope";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/700-italic.css";
import "./index.css";
import App from "./App";

// localStorage ne sert qu'au panier : la session est dans un cookie HttpOnly posé par l'API
// (mode 'cookie'), jamais accessible au JavaScript de la page.
const browserStorage: AsyncStorageLike = {
  getItem: async (key) => window.localStorage.getItem(key),
  setItem: async (key, value) => window.localStorage.setItem(key, value),
  removeItem: async (key) => window.localStorage.removeItem(key),
};

initCore({
  apiUrl: import.meta.env.VITE_API_URL,
  authMode: "cookie",
  storage: browserStorage,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
