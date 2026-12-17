// Onglet Ads — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useEffect } from 'react';
import { useAds } from '@lumoo/core';
import type { Ad, AdPosition } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { Skeleton, SkeletonGroup, repeat } from '../Skeleton';
import AdForm from './AdForm';
import { Pencil, Trash2 } from 'lucide-react';
import ActionButton from '../ActionButton';
import { useConfirm } from './console';
import { Button, EmptyState, Page, PageHeader } from './ui';
import { Megaphone, Plus } from 'lucide-react';

const POSITIONS: Partial<Record<AdPosition, string>> = { top: 'Haut de page', middle: 'Milieu de page', footer: 'Bas de page' };

export default function AdsTab() {
  const { ads, updateAd, deleteAd, loading, error: adsError } = useAds();
  const { showToast } = useToast();
  const confirm = useConfirm();
  // Erreur renvoyée par l'API (validation, droits…) lors d'une action sur une publicité.
  useEffect(() => { if (adsError) showToast(adsError, 'error'); }, [adsError, showToast]);
  const [showAdd, setShowAdd] = useState(false);
  const [editingAd, setEditingAd] = useState<Ad | null>(null);
  // Publicité en cours d'activation / désactivation (interrupteur bloqué pendant l'envoi).
  const [toggling, setToggling] = useState<string | null>(null);

  const toggle = async (ad: Ad) => {
    setToggling(ad.id);
    const updated = await updateAd(ad.id, { active: !ad.active });
    setToggling(null);
    if (updated) showToast(updated.active ? 'Publicité activée : elle est visible dans la boutique.' : "Publicité désactivée : elle n'apparaît plus dans la boutique.");
  };

  const remove = async (ad: Ad) => {
    if (!(await confirm({ title: `Supprimer « ${ad.title} » ?`, confirmLabel: 'Supprimer', danger: true }))) return;
    const ok = await deleteAd(ad.id);
    showToast(ok ? 'Publicité supprimée.' : "La publicité n'a pas pu être supprimée.", ok ? undefined : 'error');
  };

  return (
    <Page>
      <PageHeader
        title="Publicités"
        count={ads.length}
        description="Bannières affichées sur la page d'accueil de la boutique."
        actions={<Button variant="primary" icon={Plus} onClick={() => setShowAdd(true)}>Nouvelle publicité</Button>}
      />
      {!loading && ads.length === 0 && (
        <div className="rounded-2xl border border-line bg-white"><EmptyState icon={Megaphone} title="Aucune publicité" message="Créez une bannière pour mettre une offre en avant." /></div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading && ads.length === 0 ? (
          <SkeletonGroup label="Chargement des publicités…" className="contents">
            {repeat(3, (i) => (
              <div key={i} className="bg-white rounded-3xl border-2 border-gray-100 overflow-hidden flex flex-col">
                <Skeleton className="h-48 w-full" />
                <div className="p-4 flex flex-col gap-2">
                  <Skeleton className="h-4 w-2/3 rounded-full" />
                  <Skeleton className="h-3 w-1/3 rounded-full" />
                </div>
              </div>
            ))}
          </SkeletonGroup>
        ) :
          ads.map(ad => (
            <div key={ad.id} className={`bg-white rounded-3xl border-2 transition-all overflow-hidden flex flex-col ${ad.active ? 'border-gray-100 shadow-sm' : 'border-red-100 opacity-60 bg-red-50/10'}`}>
              <div className="h-48 bg-gray-100 relative">
                <img src={ad.image_url} alt="" className="w-full h-full object-contain bg-white p-2" />
                <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2.5 py-1 rounded-full font-bold">{POSITIONS[ad.position] ?? ad.position}</div>
                {!ad.active && <div className="absolute inset-0 bg-red-900/20 flex items-center justify-center"><span className="bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg">DÉSACTIVÉE</span></div>}
              </div>
              <div className="p-4 space-y-4 flex-1 flex flex-col justify-between">
                <h4 className="font-bold text-gray-800 text-sm line-clamp-1">{ad.title}</h4>
                {/* Interrupteur : activer / désactiver l'affichage dans la boutique. */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={ad.active}
                  aria-label={`Afficher « ${ad.title} » dans la boutique`}
                  disabled={toggling === ad.id}
                  onClick={() => void toggle(ad)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-left transition-colors duration-200 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-wait disabled:opacity-70"
                >
                  <span className="flex flex-col">
                    <span className="text-sm font-bold text-gray-800">{ad.active ? 'Activée' : 'Désactivée'}</span>
                    <span className="text-xs text-gray-600">{ad.active ? 'Visible dans la boutique' : 'Masquée dans la boutique'}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${ad.active ? 'bg-green-600' : 'bg-gray-300'}`}
                  >
                    <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${ad.active ? 'translate-x-6' : 'translate-x-1'}`} />
                  </span>
                </button>
                <div className="flex gap-2">
                  <ActionButton icon={Pencil} label="Modifier" tone="blue" onClick={() => setEditingAd(ad)} />
                  <ActionButton icon={Trash2} label="Supprimer" tone="red" onClick={() => void remove(ad)} />
                </div>
              </div>
            </div>
          ))
        }
      </div>

      {showAdd && <AdForm onClose={() => setShowAdd(false)} />}
      {editingAd && <AdForm ad={editingAd} onClose={() => setEditingAd(null)} />}
    </Page>
  );
}
