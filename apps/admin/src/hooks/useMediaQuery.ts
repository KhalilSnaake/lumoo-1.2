import { useSyncExternalStore } from 'react';

/** Vrai quand la fenêtre correspond à la requête CSS ; suit les redimensionnements. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}
