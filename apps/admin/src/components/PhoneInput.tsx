import React, { useEffect, useRef, useState } from 'react';
import { MALI, groupDigits, parsePhone, type PhoneCountry } from '@lumoo/core';
import CountryFlag from './CountryFlag';
import CountryPicker from './CountryPicker';

interface PhoneInputProps {
  /** « +223 70112233 » (forme renvoyée par onChange), « +22370112233 » (forme de l'API) ou vide. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  className?: string;
  required?: boolean;
  /** Champ en erreur (aria-invalid + bordure rouge). */
  invalid?: boolean;
  /** id du texte d'aide ou du message d'erreur lié au champ. */
  describedBy?: string;
  /**
   * Choix du pays par l'indicatif (par défaut). false : Mali seulement, pour les numéros qui doivent
   * être maliens (mobile money, livreurs).
   */
  international?: boolean;
}

/** Position dans le texte affiché juste après le n-ième chiffre (le curseur ne saute pas aux espaces). */
function caretAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]) && ++seen === digitCount) return i + 1;
  }
  return formatted.length;
}

/**
 * Numéro de téléphone : pays choisi à l'indicatif (Mali par défaut), chiffres groupés pendant la
 * frappe. Le pays se choisit dans une liste avec les drapeaux (CountryPicker). Coller un numéro qui commence par « + » ou « 00 » choisit le pays tout seul.
 */
export default function PhoneInput({
  value,
  onChange,
  id,
  placeholder,
  className = '',
  required = false,
  invalid = false,
  describedBy,
  international = true,
}: PhoneInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = parsePhone(value);
  const [country, setCountry] = useState<PhoneCountry>(() => (international && parsed?.country) || MALI);

  // Numéro chargé après coup (profil, commande à modifier) : le pays suit.
  const parsedCountry = international ? parsed?.country : null;
  useEffect(() => {
    if (parsedCountry) setCountry(parsedCountry);
  }, [parsedCountry]);

  const national = (parsed ? parsed.national : value.replace(/\D/g, '')).slice(0, country.max);
  const displayValue = groupDigits(national, country);
  const shownPlaceholder =
    placeholder ?? (country.iso === MALI.iso ? '84 00 72 00' : groupDigits('0'.repeat(country.min), country));

  // Numéro commencé mais incomplet : signalé à la validation du formulaire.
  const incomplete = national.length > 0 && national.length < country.min;
  useEffect(() => {
    inputRef.current?.setCustomValidity(incomplete ? `Numéro incomplet : ${country.min} chiffres attendus.` : '');
  }, [incomplete, country.min]);

  const emit = (c: PhoneCountry, digits: string) => onChange(digits ? `+${c.dial} ${digits}` : '');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;

    // Numéro collé avec son indicatif : on prend le pays du numéro.
    if (/^\s*(\+|00)/.test(rawValue)) {
      const pasted = parsePhone(rawValue);
      const pastedCountry = pasted?.country;
      if (pasted && pastedCountry && (international || pastedCountry.iso === MALI.iso)) {
        setCountry(pastedCountry);
        emit(pastedCountry, pasted.national.slice(0, pastedCountry.max));
        return;
      }
    }

    const digits = rawValue.replace(/\D/g, '').slice(0, country.max);
    const digitsBeforeCursor = rawValue
      .slice(0, e.target.selectionStart ?? rawValue.length)
      .replace(/\D/g, '')
      .slice(0, country.max).length;
    const caret = caretAfterDigits(groupDigits(digits, country), digitsBeforeCursor);

    emit(country, digits);
    requestAnimationFrame(() => inputRef.current?.setSelectionRange(caret, caret));
  };

  const handleCountry = (next: PhoneCountry) => {
    setCountry(next);
    emit(next, national.slice(0, next.max));
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div
      className={`flex min-h-12 items-center rounded-xl border bg-white transition-colors duration-150 focus-within:ring-3 ${invalid ? 'border-error focus-within:ring-error/15' : 'border-[#87938a] hover:border-ink-soft focus-within:border-primary focus-within:ring-primary/15'} ${className}`}
    >
      {international ? (
        <CountryPicker country={country} onSelect={handleCountry} />
      ) : (
        <div className="flex h-6 shrink-0 items-center gap-2 border-r border-gray-200 pl-3 pr-2.5">
          <CountryFlag iso={MALI.iso} />
          <span className="text-sm font-black tracking-tight text-gray-700">+223</span>
        </div>
      )}

      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={shownPlaceholder}
        required={required}
        autoComplete="off"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="min-w-0 flex-1 bg-transparent py-2.5 pl-3 pr-2 text-base text-ink outline-none placeholder:text-ink-soft"
      />

      {/* Nombre de chiffres attendus pour ce pays (repère visuel). */}
      <span aria-hidden="true" className="shrink-0 pr-3 text-xs font-semibold text-gray-600">
        {national.length}/{country.max}
      </span>
    </div>
  );
}
