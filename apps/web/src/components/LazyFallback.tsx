import { useEffect, useState } from 'react';

/**
 * Affiché pendant le téléchargement du code d'une fenêtre chargée à la demande (React.lazy).
 * N'apparaît qu'après 250 ms : rien ne clignote quand le code est déjà en cache,
 * mais sur un réseau lent l'utilisateur voit tout de suite que son clic est pris en compte.
 */
export default function LazyFallback() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 250);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30 p-4">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 text-base font-bold text-gray-700 shadow-xl"
      >
        <span
          aria-hidden="true"
          className="h-6 w-6 rounded-full border-[3px] border-green-200 border-t-green-600 animate-spin motion-reduce:animate-none"
        />
        Chargement…
      </div>
    </div>
  );
}
