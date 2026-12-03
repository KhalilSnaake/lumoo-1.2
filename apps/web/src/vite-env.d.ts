/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL de l'API Laravel, sans /api/v1 (ex. http://localhost:8080 en local). */
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
