import { CloudOff, MessageCircle, RefreshCw, WifiOff } from 'lucide-react';
import { LUMOO_WHATSAPP } from '@lumoo/core';
import type { ApiStatus } from '@lumoo/core';
import { cn } from '../utils/cn';

// Messages affichés quand la boutique n'arrive pas à joindre le serveur (API).
// Deux cas, deux textes : le téléphone n'a plus Internet, ou c'est notre serveur qui ne répond pas.
// La commande reste possible sur WhatsApp : c'est le canal de commande de Lumoo.

const WHATSAPP_URL = `https://wa.me/${LUMOO_WHATSAPP}?text=${encodeURIComponent('Bonjour Lumoo, je voudrais passer une commande.')}`;

const texts = (online: boolean) => online
  ? {
      icon: CloudOff,
      title: 'Lumoo ne répond pas pour le moment',
      body: 'Notre serveur est momentanément injoignable. Nous faisons le nécessaire : réessayez dans un instant.',
      banner: 'Le serveur Lumoo ne répond pas. Nouvelle tentative automatique…',
    }
  : {
      icon: WifiOff,
      title: 'Vous êtes hors ligne',
      body: 'Votre appareil n’est plus connecté à Internet. Vérifiez vos données mobiles ou le Wi-Fi : la page se mettra à jour toute seule.',
      banner: 'Pas de connexion Internet. La page se mettra à jour dès le retour du réseau.',
    };

function RetryButton({ status, className }: { status: ApiStatus; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => void status.retry()}
      disabled={status.checking}
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl font-extrabold transition-[background-color,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none',
        className,
      )}
    >
      <RefreshCw aria-hidden="true" className={cn('h-5 w-5', status.checking && 'animate-spin motion-reduce:animate-none')} />
      {status.checking ? 'Vérification…' : 'Réessayer'}
    </button>
  );
}

/** Rien n'a pu être chargé : ce bloc remplace le catalogue. */
export function ServerUnavailable({ status }: { status: ApiStatus }) {
  const t = texts(status.online);
  const Icon = t.icon;
  return (
    <section role="alert" aria-labelledby="server-down-title" className="lumoo-container py-16 sm:py-24">
      <div className="mx-auto flex max-w-xl flex-col items-center rounded-3xl border border-line bg-cream px-6 py-10 text-center sm:px-10 sm:py-14">
        <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary text-white shadow-lg shadow-primary/20">
          <Icon aria-hidden="true" className="h-10 w-10" />
        </span>
        <h2 id="server-down-title" className="mt-6 text-2xl font-black leading-tight text-ink sm:text-3xl">{t.title}</h2>
        <p className="mt-3 text-base leading-relaxed text-ink-soft">{t.body}</p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <RetryButton status={status} className="bg-primary px-6 py-3 text-white hover:bg-primary-hover focus-visible:outline-primary" />
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-6 py-3 font-extrabold text-ink transition-[filter,transform] duration-200 hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.98] motion-reduce:transition-none"
          >
            <MessageCircle aria-hidden="true" className="h-5 w-5" />
            Commander sur WhatsApp
          </a>
        </div>
        <p className="mt-6 text-sm text-ink-soft">Nouvelle tentative automatique toutes les 15 secondes.</p>
      </div>
    </section>
  );
}

/** Le catalogue est affiché mais le serveur ne répond plus : bandeau discret, la page reste utilisable. */
export function ConnectionBanner({ status }: { status: ApiStatus }) {
  const t = texts(status.online);
  const Icon = t.icon;
  return (
    <div role="status" className="sticky top-0 z-[60] bg-ink text-white">
      <div className="lumoo-container flex items-center gap-3 py-2">
        <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-brand-lime" />
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">{t.banner}</p>
        <RetryButton status={status} className="shrink-0 bg-white/10 px-3 text-sm text-white hover:bg-white/20 focus-visible:outline-white" />
      </div>
    </div>
  );
}
