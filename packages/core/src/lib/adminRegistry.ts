import type { AdminApi } from '../admin';

// Les fonctions d'administration ne sont branchées que par la console (apps/admin, enableAdminApi).
// La boutique et l'appli mobile ne les importent pas : elles ne sont pas dans leurs fichiers.
let api: AdminApi | null = null;

export function setAdminApi(next: AdminApi): void {
  api = next;
}

/** null hors de la console. */
export function getAdminApi(): AdminApi | null {
  return api;
}

/** Pour les actions réservées à la console. */
export function requireAdminApi(): AdminApi {
  if (!api) throw new Error("Action réservée à la console d'administration.");
  return api;
}
