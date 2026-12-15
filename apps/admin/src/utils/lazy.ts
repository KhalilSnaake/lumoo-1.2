import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'lumoo:chunk-reload';

/**
 * React.lazy avec une reprise : après une mise en ligne, les anciens fichiers JS n'existent plus.
 * Un visiteur qui avait la page ouverte recevrait une erreur en ouvrant une fenêtre chargée à part.
 * On recharge alors la page une seule fois (garde dans sessionStorage) pour prendre la nouvelle
 * version.
 */
export function lazyWithReload<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load();
      sessionStorage.removeItem(RELOAD_KEY);
      return mod;
    } catch (error) {
      if (!sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        window.location.reload();
        return new Promise<never>(() => {});
      }
      throw error;
    }
  });
}
