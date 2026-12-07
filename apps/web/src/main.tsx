import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initCore, type AsyncStorageLike } from "@lumoo/core";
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
