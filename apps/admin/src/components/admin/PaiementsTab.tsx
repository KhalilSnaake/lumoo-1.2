// Onglet Paiements — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useEffect } from 'react';
import { apiGetPaymentMethods, apiUpdatePaymentMethod } from '@lumoo/core';
import type { PaymentMethodConfig, PaymentMethodType } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { Field, FormModal, Input, Select } from './form';
import { SkeletonGroup, ListRowSkeleton, repeat } from '../Skeleton';
import { paymentLogos } from './shared';
import { Page, PageHeader } from './ui';

export default function PaiementsTab() {
  const [methods, setMethods] = useState<PaymentMethodConfig[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiGetPaymentMethods().then((m) => { setMethods(m); setLoading(false); });
  };
  useEffect(() => { load(); }, []);

  return (
    <Page>
      <PageHeader title="Moyens de paiement" description="Ce que le client peut choisir au moment de payer, sur le site et l'application. Effet immédiat." />
      <div className="max-w-3xl">
      {loading ? (
        <SkeletonGroup label="Chargement des méthodes de paiement…" className="space-y-3">
          {repeat(4, (i) => <ListRowSkeleton key={i} />)}
        </SkeletonGroup>
      ) : methods.length === 0 ? (
        <div role="alert" className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800 flex flex-wrap items-center justify-between gap-3">
          <span>Impossible de charger les méthodes de paiement. Vérifiez la connexion à l'API.</span>
          <button
            type="button"
            onClick={load}
            className="min-h-11 px-4 rounded-xl bg-white border border-amber-300 font-bold text-amber-800 hover:bg-amber-100 active:scale-95 transition-all"
          >
            Réessayer
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {methods.map(m => <PaymentRow key={m.id} method={m} onChanged={load} />)}
          {methods.filter(m => m.enabled).length === 0 && (
            <p className="text-sm text-red-600 font-semibold">⚠️ Aucune méthode active : le checkout n'affichera aucune option de paiement.</p>
          )}
        </div>
      )}
      </div>
    </Page>
  );
}

function PaymentRow({ method, onChanged }: { method: PaymentMethodConfig; onChanged: () => void }) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [label, setLabel] = useState(method.label);
  const [description, setDescription] = useState(method.description);
  const [type, setType] = useState<PaymentMethodType>(method.type);
  const [payUrl, setPayUrl] = useState(method.payUrl ?? '');
  const [sortOrder, setSortOrder] = useState(String(method.sortOrder));

  // NG Pay : seulement pour le mobile money (pas le paiement à la livraison).
  const canBeOnline = method.id === 'orange_money' || method.id === 'moov_money' || method.id === 'wave';
  const typeLabel = method.type === 'online' ? 'Payé en ligne (NG Pay)' : method.type === 'link' ? 'Page de paiement en ligne' : method.type === 'cash' ? 'À la livraison' : 'Numéro + WhatsApp';
  // Repart des valeurs enregistrées : une saisie abandonnée ne réapparaît pas.
  const openForm = () => {
    setLabel(method.label);
    setDescription(method.description ?? '');
    setType(method.type);
    setPayUrl(method.payUrl ?? '');
    setSortOrder(String(method.sortOrder));
    setEditing(true);
  };

  const toggle = async () => {
    const ok = await apiUpdatePaymentMethod(method.id, { enabled: !method.enabled });
    if (!ok) showToast('Échec de la mise à jour.', 'error');
    else { showToast(`${method.label} ${!method.enabled ? 'activée' : 'désactivée'}`); onChanged(); }
  };

  const save = async () => {
    setSaving(true);
    const ok = await apiUpdatePaymentMethod(method.id, {
      label: label.trim() || method.label,
      description: description.trim(),
      type,
      payUrl: type === 'link' ? payUrl.trim() || null : null,
      sortOrder: Number(sortOrder) || 0,
    });
    setSaving(false);
    if (!ok) { showToast("Échec de l'enregistrement.", 'error'); return; }
    showToast('Enregistré ✅'); setEditing(false); onChanged();
  };

  return (
    <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">{paymentLogos[method.id]}</div>
          <div className="min-w-0">
            <p className="font-bold text-gray-800 truncate">{method.label}</p>
            <p className="text-xs text-gray-400 truncate">{typeLabel}{method.description ? ` · ${method.description}` : ''}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <button onClick={openForm} className="min-h-11 cursor-pointer px-2 text-sm font-bold text-primary hover:underline">Modifier</button>
          <button onClick={toggle} role="switch" aria-checked={method.enabled} aria-label={`${method.enabled ? 'Désactiver' : 'Activer'} ${method.label}`} className={`relative w-12 h-7 rounded-full transition-colors ${method.enabled ? 'bg-primary' : 'bg-gray-300'}`}>
            <span className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow transition-transform ${method.enabled ? 'translate-x-5' : ''}`} />
          </button>
        </div>
      </div>

      {editing && (
        <FormModal title={`Modifier ${method.label}`} editing submitLabel="Enregistrer" busy={saving} onSubmit={save} onClose={() => setEditing(false)} steps={[{
          title: 'Moyen de paiement',
          content: (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field id="pay-label" label="Nom affiché" required><Input value={label} onChange={setLabel} minLength={2} maxLength={100} /></Field>
              <Field id="pay-order" label="Ordre d'affichage" required hint="1 s'affiche en premier.">
                <Input type="number" inputMode="numeric" min={0} max={1000} step={1} value={sortOrder} onChange={setSortOrder} />
              </Field>
              <Field id="pay-description" label="Description" className="col-span-2"><Input value={description} onChange={setDescription} maxLength={255} /></Field>
              <Field
                id="pay-type" label="Type" required className="col-span-2"
                hint={type === 'online' ? "Payé sur la page NG Pay, puis vérifié automatiquement. À choisir seulement quand NG SYSTEM a autorisé l'adresse IP du serveur." : undefined}
              >
                <Select value={type} onChange={(v) => setType(v as PaymentMethodType)}>
                  <option value="cash">À la livraison (espèces)</option>
                  <option value="manual">Numéro + WhatsApp</option>
                  <option value="link">Page de paiement en ligne</option>
                  {canBeOnline ? <option value="online">Payé en ligne par NG Pay</option> : null}
                </Select>
              </Field>
              {type === 'link' && (
                <Field id="pay-url" label="Adresse de la page de paiement" className="col-span-2" hint="À remplir seulement quand vous avez un vrai fournisseur de paiement.">
                  <Input type="url" pattern="https://.+" value={payUrl} onChange={setPayUrl} maxLength={500} placeholder="https://" />
                </Field>
              )}
            </div>
          ),
        }]} />
      )}
    </div>
  );
}
