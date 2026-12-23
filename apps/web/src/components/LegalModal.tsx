import { useRef } from 'react';
import { FileText, Scale, X } from 'lucide-react';
import { getLegalDoc, LEGAL_DOCS_DRAFT } from '@lumoo/core';
import { useModalDialog } from '../hooks/useModalDialog';

// Affiche un document légal (CGU/CGV/confidentialité/mentions) — source UNIQUE partagée
// avec le mobile : packages/core/src/legal/documents.ts. Modifier là -> web + mobile à jour.
export default function LegalModal({ slug, onClose }: { slug: string; onClose: () => void }) {
  const doc = getLegalDoc(slug);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Fenêtre modale : Échap ferme, focus gardé dedans, puis rendu au lien qui l'a ouverte.
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, closeRef);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-ink/55" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] bg-white shadow-lift"
      >
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-white px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <FileText aria-hidden="true" className="h-5 w-5" />
          </span>
          <h2 id="legal-modal-title" className="min-w-0 flex-1 text-lg font-extrabold text-ink">
            {doc?.title ?? 'Informations légales'}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:bg-cream"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {!doc ? (
            <p className="text-base text-ink-soft">Document introuvable.</p>
          ) : (
            <>
              {LEGAL_DOCS_DRAFT && (
                <p className="mb-5 flex items-start gap-2 rounded-[16px] border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                  <Scale aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  Modèle à faire valider par un juriste. Les éléments entre crochets […] sont à compléter.
                </p>
              )}

              {doc.intro && <p className="text-[0.9375rem] leading-7 text-ink">{doc.intro}</p>}

              {doc.sections.map((s) => (
                <section key={s.heading} className="mt-6">
                  <h3 className="text-base font-extrabold text-ink">{s.heading}</h3>
                  {s.paragraphs.map((para, i) => (
                    <p key={i} className="mt-2 text-[0.9375rem] leading-7 text-ink-soft">{para}</p>
                  ))}
                </section>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
