import { useRef } from 'react';
import { getLegalDoc } from '@lumoo/core';
import { Check, Clock, Eye, Heart, Mail, MapPin, Phone, Users, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { usePaymentMethods } from '../hooks/usePaymentMethods';

// Les textes viennent de packages/core/src/legal/documents.ts (partagés avec le mobile, qui les
// affiche tels quels) : ils commencent par « 1. », « ✓ » ou un émoji. Ici, la page met ses propres
// pastilles et icônes, on retire donc ces préfixes à l'affichage (sans changer les textes).
const STEP_PREFIX = /^\s*\d+\.\s*/;
const CHECK_PREFIX = /^\s*✓\s*/;
const CONTACT_PREFIX = /^\s*(📞|📧|📍)\s*/u;

/** « Téléphone / WhatsApp : +223 … » → { label, value }. */
function splitContact(line: string): { label: string; value: string } {
  const text = line.replace(CONTACT_PREFIX, '');
  const at = text.indexOf(':');
  return at === -1 ? { label: '', value: text } : { label: text.slice(0, at).trim(), value: text.slice(at + 1).trim() };
}

const card = 'rounded-[20px] border border-line p-5 sm:p-6';
const h2 = 'mb-4 flex items-center gap-2.5 text-xl font-extrabold text-ink sm:text-2xl';

export default function AboutPage({ onClose }: { onClose: () => void }) {
  const doc = getLegalDoc('apropos');
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, closeRef);
  // Seulement les moyens de paiement activés dans la console.
  const payments = usePaymentMethods();

  const [mission, values, how, why, hours, contact, team] = doc?.sections ?? [];
  const steps = how?.paragraphs.filter((p) => STEP_PREFIX.test(p)) ?? [];
  const howNotes = how?.paragraphs.filter((p) => !STEP_PREFIX.test(p)) ?? [];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-ink/55" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[24px] bg-white shadow-lift"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-primary px-6 py-6 sm:px-8">
          <div>
            <h2 id="about-title" className="text-2xl font-black text-white sm:text-3xl">{doc?.title ?? 'À propos de Lumoo'}</h2>
            {doc?.intro && <p className="mt-1.5 text-[0.9375rem] text-white/90">{doc.intro}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors duration-200 hover:bg-white/25"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {!doc ? (
          <p className="p-8 text-center text-base text-ink-soft">Page introuvable.</p>
        ) : (
          <div className="space-y-6 p-6 sm:p-8">
            <section className={`${card} bg-primary-soft/50`}>
              <h3 className={h2}>
                <Eye aria-hidden="true" className="h-6 w-6 text-primary" /> Notre vision
              </h3>
              <p className="text-base leading-7 text-ink">
                Devenir la référence du commerce en ligne au Mali, où chaque famille accède facilement à des produits
                de qualité, et où chaque producteur local peut vendre à plus grande échelle.
              </p>
            </section>

            {mission && (
              <section className={`${card} bg-primary-soft/50`}>
                <h3 className={h2}>
                  <Heart aria-hidden="true" className="h-6 w-6 text-primary" /> {mission.heading}
                </h3>
                {mission.paragraphs.map((para, i) => (
                  <p key={i} className="mb-2 text-base leading-7 text-ink last:mb-0">{para}</p>
                ))}
              </section>
            )}

            {values && (
              <section>
                <h3 className={h2}>{values.heading}</h3>
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {values.paragraphs.map((value, i) => (
                    <li key={i} className="rounded-[16px] border border-line bg-cream/60 p-4 text-[0.9375rem] leading-6 text-ink">{value}</li>
                  ))}
                </ul>
              </section>
            )}

            {how && (
              <section className={`${card} bg-cream/60`}>
                <h3 className={h2}>{how.heading}</h3>
                <ol className="space-y-3">
                  {steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                        {i + 1}
                      </span>
                      <p className="pt-1 text-base leading-6 text-ink">{step.replace(STEP_PREFIX, '')}</p>
                    </li>
                  ))}
                </ol>
                {howNotes.map((note, i) => (
                  <p key={i} className="mt-4 text-[0.9375rem] leading-6 text-ink-soft">{note}</p>
                ))}
              </section>
            )}

            {why && (
              <section>
                <h3 className={h2}>{why.heading}</h3>
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {why.paragraphs.map((reason, i) => (
                    <li key={i} className="flex items-start gap-3 rounded-[16px] border border-line p-3.5">
                      <Check aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={3} />
                      <span className="text-[0.9375rem] leading-6 text-ink">{reason.replace(CHECK_PREFIX, '')}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {payments.length > 0 && (
              <section>
                <h3 className={h2}>Moyens de paiement</h3>
                <ul className="flex flex-wrap gap-3">
                  {payments.map(({ id, label, Logo }) => (
                    <li key={id} className="flex min-h-16 items-center gap-3 rounded-[16px] border border-line bg-white px-4 py-2">
                      <Logo className="h-10 w-10" />
                      <span className="text-[0.9375rem] font-semibold text-ink">{label}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {hours && (
              <section className={`${card} flex items-start gap-4 bg-cream/60`}>
                <Clock aria-hidden="true" className="mt-1 h-6 w-6 shrink-0 text-primary" />
                <div>
                  <h3 className="mb-2 text-lg font-extrabold text-ink">{hours.heading}</h3>
                  {hours.paragraphs.map((line, i) => (
                    <p key={i} className="text-[0.9375rem] leading-7 text-ink">{line}</p>
                  ))}
                </div>
              </section>
            )}

            {contact && (
              <section>
                <h3 className={h2}>{contact.heading}</h3>
                <ul className="space-y-3">
                  {contact.paragraphs.map((line, i) => {
                    const { label, value } = splitContact(line);
                    const rowClass = 'flex min-h-14 items-center gap-3 rounded-[16px] border border-line bg-white p-4';
                    if (line.trimStart().startsWith('📞')) {
                      return (
                        <li key={i}>
                          <a href={`tel:${value.replace(/[^\d+]/g, '')}`} className={`${rowClass} transition-colors duration-200 hover:bg-cream`}>
                            <Phone aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                            <span><span className="block text-sm text-ink-soft">{label}</span><span className="font-semibold text-ink">{value}</span></span>
                          </a>
                        </li>
                      );
                    }
                    if (line.trimStart().startsWith('📧')) {
                      return (
                        <li key={i}>
                          <a href={`mailto:${value}`} className={`${rowClass} transition-colors duration-200 hover:bg-cream`}>
                            <Mail aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                            <span><span className="block text-sm text-ink-soft">{label}</span><span className="font-semibold text-ink">{value}</span></span>
                          </a>
                        </li>
                      );
                    }
                    if (line.trimStart().startsWith('📍')) {
                      return (
                        <li key={i} className={rowClass}>
                          <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                          <span><span className="block text-sm text-ink-soft">{label}</span><span className="font-semibold text-ink">{value}</span></span>
                        </li>
                      );
                    }
                    return <li key={i} className="text-[0.9375rem] leading-6 text-ink-soft">{line}</li>;
                  })}
                </ul>
              </section>
            )}

            {team && (
              <section className={`${card} bg-primary-soft/50 text-center`}>
                <h3 className={`${h2} justify-center`}>
                  <Users aria-hidden="true" className="h-6 w-6 text-primary" /> {team.heading}
                </h3>
                {team.paragraphs.map((para, i) => (
                  <p key={i} className="text-base leading-7 text-ink">{para}</p>
                ))}
              </section>
            )}

            <div className="border-t border-line pt-5">
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[14px] bg-primary px-6 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.99]"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
