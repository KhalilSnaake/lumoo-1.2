/**
 * Affiché pendant le téléchargement d'une fenêtre chargée à part (admin, compte, suivi…).
 * Sur un réseau lent, le clic donne tout de suite un retour au lieu de sembler ignoré.
 */
export default function LazyFallback() {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/30" role="status" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-xl">
        <span
          aria-hidden="true"
          className="h-6 w-6 rounded-full border-[3px] border-green-200 border-t-green-600 motion-safe:animate-spin"
        />
        <span className="font-bold text-gray-800">Chargement…</span>
      </div>
    </div>
  );
}
