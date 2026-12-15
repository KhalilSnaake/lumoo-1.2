const { protocol, hostname, host } = window.location;

/** Adresse de la boutique : VITE_SHOP_URL, sinon office.<domaine> → <domaine>, sinon le site local. */
export const SHOP_URL: string =
  import.meta.env.VITE_SHOP_URL
  || (hostname.startsWith('office.') ? `${protocol}//${host.replace(/^office\./, '')}` : 'http://localhost:5173');
