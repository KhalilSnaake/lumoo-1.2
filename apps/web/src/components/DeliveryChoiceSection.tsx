import { ASAP, deliveryDayHeading as dayHeading, deliveryHour as hour, formatDayMonth, groupDistrictsByCommune, groupSlotsByDay, slotKey } from '@lumoo/core';
import type { DeliveryChoice } from '@lumoo/core';
import { Clock, Gift, Info, MapPin, RefreshCw, Truck } from 'lucide-react';
import { formatPrice } from '../utils/product';

const fieldClass =
  'min-h-11 w-full rounded-[12px] border border-line bg-white px-4 py-3 text-base text-ink focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10';

/**
 * Quartier et créneau de livraison, avec les messages d'offre, de livraison offerte et de minimum.
 * N'affiche que ce que la console a activé : tout éteint, il ne montre rien de plus qu'avant.
 */
export default function DeliveryChoiceSection({ idPrefix, choice, savedAddress = false, districtInAddress = false }: {
  idPrefix: string;
  choice: DeliveryChoice;
  /** Adresse enregistrée choisie : son quartier est repris, ou demandé une seule fois. */
  savedAddress?: boolean;
  /** Nouvelle adresse : le quartier est demandé dans le bloc adresse (DistrictField). */
  districtInAddress?: boolean;
}) {
  const { options, loadError, reload, slot, setSlot, quote } = choice;

  if (!options) {
    return loadError ? (
      <div role="alert" className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3">
        <Info aria-hidden="true" className="h-5 w-5 shrink-0 text-error" />
        <p className="flex-1 text-sm text-ink">Impossible de charger les options de livraison. Vérifiez votre connexion.</p>
        <button
          type="button"
          onClick={reload}
          className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line px-4 text-sm font-bold text-primary transition-colors duration-200 hover:bg-cream active:scale-95"
        >
          <RefreshCw aria-hidden="true" className="h-4 w-4" /> Réessayer
        </button>
      </div>
    ) : (
      // Place réservée pendant le chargement (pas de saut de contenu).
      <div aria-hidden="true" className="h-12 animate-pulse rounded-[14px] bg-cream motion-reduce:animate-none" />
    );
  }

  const openSlots = options.slots.filter((s) => s.open);

  return (
    <div className="space-y-4">
      {options.launchOffer ? (
        <p className="flex items-center gap-2 rounded-[14px] bg-primary-soft p-3 text-sm font-semibold text-primary">
          <Gift aria-hidden="true" className="h-5 w-5 shrink-0" />
          Livraison offerte jusqu'au {formatDayMonth(options.launchOffer.endsOn)} !
        </p>
      ) : null}

      {choice.districtFromAddress && (
        <p className="flex items-center gap-1.5 text-sm text-ink-soft">
          <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
          <span>
            Quartier : <strong className="text-ink">{choice.districtName}</strong> · {quote.fee === 0
              ? <strong className="text-primary">livraison offerte</strong>
              : <>livraison <strong className="tabular-nums text-ink">{formatPrice(quote.fee)}</strong></>}
          </span>
        </p>
      )}

      {!districtInAddress && <DistrictField idPrefix={idPrefix} choice={choice} savedAddress={savedAddress} />}

      {choice.showSlots && (
        <fieldset>
          <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Clock aria-hidden="true" className="h-4 w-4 text-primary" /> Quand souhaitez-vous être livré ?{choice.needsSlot ? ' *' : ''}
          </legend>
          <div className="space-y-3">
            {options.asapEnabled && (
              <SlotChip selected={slot === ASAP} onClick={() => setSlot(ASAP)} label="Dès que possible" wide />
            )}
            {groupSlotsByDay(options.slots).map(([date, slots]) => (
              <div key={date}>
                <p className="mb-1.5 text-sm font-bold text-ink-soft">{dayHeading(date)}</p>
                <div className="flex flex-wrap gap-2">
                  {slots.map((s) => {
                    const key = slotKey(s);
                    const few = s.open && s.remaining != null && s.remaining <= 2;
                    return (
                      <SlotChip
                        key={key}
                        selected={slot === key}
                        disabled={!s.open}
                        onClick={() => setSlot(key)}
                        label={`${hour(s.start)} – ${hour(s.end)}`}
                        note={!s.open ? 'complet' : few ? `${s.remaining} place${s.remaining! > 1 ? 's' : ''}` : undefined}
                        ariaLabel={`${dayHeading(date)}, ${hour(s.start)} à ${hour(s.end)}${!s.open ? ', complet' : ''}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
            {openSlots.length === 0 && !options.asapEnabled && (
              <p role="status" className="rounded-[12px] bg-cream p-3 text-sm text-ink">
                Aucun créneau libre pour le moment. Réessayez un peu plus tard ou écrivez-nous sur WhatsApp.
              </p>
            )}
          </div>
        </fieldset>
      )}

      {quote.missingForFree != null && quote.missingForFree > 0 && (
        <p className="flex items-center gap-2 rounded-[14px] bg-cream p-3 text-sm text-ink">
          <Truck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
          <span>Plus que <strong className="tabular-nums">{formatPrice(quote.missingForFree)}</strong> d'articles pour la livraison offerte.</span>
        </p>
      )}

      {quote.missingForMinimum > 0 && options.minOrderAmount != null && (
        <p role="alert" className="flex items-center gap-2 rounded-[14px] bg-red-50 p-3 text-sm text-error">
          <Info aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span>
            Commande minimum : <strong className="tabular-nums">{formatPrice(options.minOrderAmount)}</strong>.
            Ajoutez encore <strong className="tabular-nums">{formatPrice(quote.missingForMinimum)}</strong> d'articles.
          </span>
        </p>
      )}
    </div>
  );
}

/** Liste des quartiers livrables, avec le prix. Rien si le quartier vient déjà de l'adresse enregistrée. */
export function DistrictField({ idPrefix, choice, savedAddress = false }: { idPrefix: string; choice: DeliveryChoice; savedAddress?: boolean }) {
  const { options, districtId, setDistrictId, quote } = choice;
  if (!options || !choice.needsDistrict || choice.districtFromAddress) return null;
  return (
    <div>
      <label htmlFor={`${idPrefix}-district`} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
        <MapPin aria-hidden="true" className="h-4 w-4 text-primary" /> Quartier de livraison *
      </label>
      <select
        id={`${idPrefix}-district`}
        value={districtId ?? ''}
        onChange={(e) => setDistrictId(e.target.value ? Number(e.target.value) : null)}
        required
        aria-describedby={`${idPrefix}-district-help`}
        className={fieldClass}
      >
        <option value="">-- Choisir le quartier --</option>
        {groupDistrictsByCommune(options.districts).map(([c, list]) => (
          <optgroup key={c} label={c}>
            {list.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </optgroup>
        ))}
      </select>
      <p id={`${idPrefix}-district-help`} className="mt-1.5 text-sm text-ink-soft">
        {districtId == null
          ? `${savedAddress ? 'Demandé une seule fois : il sera gardé avec votre adresse. ' : ''}Votre quartier n'est pas dans la liste ? Écrivez-nous sur WhatsApp.`
          : quote.fee === 0
            ? <><strong className="text-primary">Livraison offerte</strong>{quote.baseFee > 0 ? ` (au lieu de ${formatPrice(quote.baseFee)})` : ''}</>
            : <>Livraison : <strong className="tabular-nums text-ink">{formatPrice(quote.fee)}</strong></>}
      </p>
    </div>
  );
}

function SlotChip({ selected, disabled, onClick, label, note, ariaLabel, wide }: {
  selected: boolean; disabled?: boolean; onClick: () => void; label: string; note?: string; ariaLabel?: string; wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-[12px] border-2 px-4 py-1.5 text-[0.9375rem] font-bold transition-colors duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 active:scale-95 disabled:cursor-not-allowed disabled:border-line disabled:bg-cream disabled:text-ink-soft disabled:active:scale-100 ${wide ? 'w-full' : ''} ${selected ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink hover:border-primary/40'}`}
    >
      <span className={disabled ? 'line-through' : ''}>{label}</span>
      {note ? <span className={`text-xs font-semibold ${selected ? 'text-white/90' : disabled ? 'text-ink-soft' : 'text-brand-raspberry'}`}>{note}</span> : null}
    </button>
  );
}

/**
 * Articles / Livraison / Total à payer, à partir des réglages de la console (onglet Livraison).
 * Même affichage dans le panier et dans le formulaire de commande : chargement, erreur réseau,
 * « selon le quartier », montant, offerte. `notices` ajoute sous le total l'erreur (avec
 * « Réessayer ») et le minimum de commande, pour l'écran du panier qui n'a pas le choix du quartier.
 */
export function DeliveryTotals({ subtotal, choice, className = '', notices = false }: {
  subtotal: number; choice: DeliveryChoice; className?: string; notices?: boolean;
}) {
  const { quote, options, loadError, reload } = choice;
  const pendingDistrict = !!options && choice.needsDistrict && choice.districtId == null;
  // Frais pas encore connus : le total affiché ne comprend que les articles.
  const feeKnown = !!options && !pendingDistrict;
  const minimum = options?.minOrderAmount ?? null;
  return (
    <div className={className}>
      <dl className="space-y-1.5 text-[0.9375rem]">
        <div className="flex justify-between gap-3 text-ink-soft">
          <dt>Articles</dt>
          <dd className="tabular-nums text-ink">{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-ink-soft">
          <dt>Livraison</dt>
          <dd className="text-right tabular-nums text-ink">
            {!options
              ? loadError
                ? <span className="text-ink-soft">non disponible</span>
                : <span aria-label="Calcul en cours" className="inline-block h-4 w-16 animate-pulse rounded bg-line align-middle motion-reduce:animate-none" />
              : pendingDistrict ? <span className="text-ink-soft">selon le quartier</span>
              : quote.fee === 0
                ? quote.baseFee > 0
                  ? <><span className="mr-1.5 text-ink-soft line-through">{formatPrice(quote.baseFee)}</span><strong className="text-primary">Offerte</strong></>
                  : <strong className="text-primary">Offerte</strong>
                : formatPrice(quote.fee)}
          </dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-line pt-2 text-base font-extrabold text-primary">
          <dt>{feeKnown ? 'Total à payer' : 'Total (hors livraison)'}</dt>
          <dd className="tabular-nums">{formatPrice(choice.amountDue)}</dd>
        </div>
      </dl>
      {notices && !options && loadError && (
        <div role="alert" className="mt-3 flex items-center gap-3 rounded-[14px] border border-line bg-white p-3">
          <Info aria-hidden="true" className="h-5 w-5 shrink-0 text-error" />
          <p className="flex-1 text-sm text-ink">Frais de livraison indisponibles. Vérifiez votre connexion.</p>
          <button
            type="button"
            onClick={reload}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line px-4 text-sm font-bold text-primary transition-colors duration-200 hover:bg-cream active:scale-95"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" /> Réessayer
          </button>
        </div>
      )}
      {notices && minimum != null && quote.missingForMinimum > 0 && (
        <p role="status" className="mt-3 flex items-center gap-2 rounded-[14px] bg-red-50 p-3 text-sm text-error">
          <Info aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span>
            Commande minimum : <strong className="tabular-nums">{formatPrice(minimum)}</strong>.
            Ajoutez encore <strong className="tabular-nums">{formatPrice(quote.missingForMinimum)}</strong> d'articles.
          </span>
        </p>
      )}
    </div>
  );
}
