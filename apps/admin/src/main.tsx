import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { enableAdminApi, initCore } from '@lumoo/core';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
import App from './App';

// Session propre à la console (cookie HttpOnly posé par l'API), distincte de celle de la boutique.
initCore({
  apiUrl: import.meta.env.VITE_API_URL,
  authMode: 'cookie',
  csrfCookie: 'XSRF-TOKEN-CONSOLE',
});
enableAdminApi();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
