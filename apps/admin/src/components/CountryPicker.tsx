import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { PHONE_COUNTRIES, type PhoneCountry } from '@lumoo/core';
import CountryFlag from './CountryFlag';

/**
 * Choix du pays de l'indicatif : bouton (drapeau + indicatif) qui ouvre une liste avec les drapeaux.
 * Clavier : flèches, Début/Fin, Entrée ou Espace pour choisir, Échap pour fermer sans changer,
 * une lettre pour aller au pays qui commence par elle.
 */
export default function CountryPicker({
  country,
  onSelect,
}: {
  country: PhoneCountry;
  onSelect: (country: PhoneCountry) => void;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(0, PHONE_COUNTRIES.findIndex((c) => c.iso === country.iso));
  const [active, setActive] = useState(selectedIndex);

  const openList = () => {
    setActive(selectedIndex);
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const choose = (index: number) => {
    setOpen(false);
    onSelect(PHONE_COUNTRIES[index]);
  };

  // Ouverte : le focus va sur la liste ; un clic ailleurs la ferme.
  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  // Le pays actif reste visible quand on se déplace au clavier.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, listId]);

  const onListKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const last = PHONE_COUNTRIES.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        return;
      case 'ArrowUp':
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        return;
      case 'Home':
        e.preventDefault();
        setActive(0);
        return;
      case 'End':
        e.preventDefault();
        setActive(last);
        return;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        return;
      case 'Escape':
        // Ne ferme que la liste, pas la fenêtre qui la contient (useModalDialog écoute Échap).
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      case 'Tab':
        close(false);
        return;
    }
    if (e.key.length === 1 && /\p{L}/u.test(e.key)) {
      const letter = e.key.toLocaleLowerCase('fr');
      const starts = (c: PhoneCountry) =>
        c.name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').startsWith(letter);
      // Pays suivant qui commence par cette lettre (appuis répétés : on passe au suivant).
      const order = [...PHONE_COUNTRIES.keys()].map((k) => (active + 1 + k) % PHONE_COUNTRIES.length);
      const next = order.find((k) => starts(PHONE_COUNTRIES[k]));
      if (next !== undefined) setActive(next);
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Pays : ${country.name} (+${country.dial}). Changer de pays`}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openList();
          }
        }}
        className="flex h-11 cursor-pointer items-center gap-1.5 rounded-l-xl border-r border-gray-200 pl-3 pr-2 transition-colors duration-200 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-600"
      >
        <CountryFlag iso={country.iso} />
        <span className="text-sm font-black tracking-tight text-gray-700">+{country.dial}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 text-gray-600 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label="Pays de l’indicatif"
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onListKey}
          className="absolute left-0 top-full z-30 mt-2 max-h-64 w-72 max-w-[calc(100vw-4rem)] overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-1.5 shadow-xl shadow-gray-300/50 focus:outline-none"
        >
          {PHONE_COUNTRIES.map((c, i) => {
            const selected = c.iso === country.iso;
            return (
              <li
                key={c.iso}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                onClick={() => choose(i)}
                onMouseMove={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-base transition-colors duration-150 ${i === active ? 'bg-green-50' : ''} ${selected ? 'font-bold text-green-800' : 'text-gray-800'}`}
              >
                <CountryFlag iso={c.iso} />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="text-sm font-semibold text-gray-600">+{c.dial}</span>
                {selected ? <Check aria-hidden="true" className="h-4 w-4 text-green-700" /> : <span className="w-4" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
