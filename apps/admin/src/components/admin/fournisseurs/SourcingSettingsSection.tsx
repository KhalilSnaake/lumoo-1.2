// Réglages des suggestions : combien coûtent un arrêt et un kilomètre de plus pour le livreur.
import { useState } from 'react';
import { apiUpdateSourcingSettings, errorMessage } from '@lumoo/core';
import type { SourcingSettings } from '@lumoo/core';
import { useToast } from '../../../context/ToastContext';
import { Field, Input } from '../form';
import { Button, fmtMoney, Panel } from '../ui';
import { toNullableInt } from '../livraison/shared';

export default function SourcingSettingsSection({ settings, onSaved }: { settings: SourcingSettings; onSaved: () => void }) {
  const { showToast } = useToast();
  const [stopCost, setStopCost] = useState(String(settings.stop_cost));
  const [kmCost, setKmCost] = useState(String(settings.km_cost));
  const [saving, setSaving] = useState(false);

  const stop = toNullableInt(stopCost) ?? 0;
  const km = toNullableInt(kmCost) ?? 0;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiUpdateSourcingSettings({ stop_cost: stop, km_cost: km });
      showToast('Réglages enregistrés. Les suggestions en tiennent compte tout de suite.');
      onSaved();
    } catch (err) {
      showToast(errorMessage(err, "Les réglages n'ont pas pu être enregistrés."), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="grid gap-5 xl:grid-cols-2">
      <Panel title="Coût d'une course">
        <div className="space-y-4 p-5 pt-3">
          <p className="text-sm text-ink-soft">
            Pour chaque commande, la console compare les prix d'achat, mais aussi le trajet du livreur :
            un fournisseur un peu plus cher mais tout près, ou qui a tous les articles, peut rapporter plus.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="sourcing-stop" label="Coût d'un arrêt de plus" hint="Temps du livreur et attente chez un fournisseur.">
              <Input type="number" inputMode="numeric" min={0} step={50} value={stopCost} onChange={setStopCost} suffix="FCFA" />
            </Field>
            <Field id="sourcing-km" label="Coût d'un kilomètre" hint="Carburant et temps de route.">
              <Input type="number" inputMode="numeric" min={0} step={25} value={kmCost} onChange={setKmCost} suffix="FCFA" />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
          </div>
        </div>
      </Panel>

      <Panel title="Comment la console choisit">
        <div className="space-y-3 p-5 pt-3 text-sm text-ink">
          <p>Pour chaque plan possible, elle additionne :</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>le prix d'achat des articles ;</li>
            <li>{fmtMoney(stop)} par fournisseur où passer ;</li>
            <li>{fmtMoney(km)} par kilomètre entre chaque fournisseur et le client.</li>
          </ul>
          <p>Elle propose ensuite trois plans : <strong>le meilleur choix</strong> (le total le plus bas), <strong>le moins cher</strong> (achats seuls) et <strong>le moins d'arrêts</strong>.</p>
          <p className="text-ink-soft">
            Distance : calculée par GPS quand le fournisseur et le client ont une position ; sinon estimée
            (même quartier : 1 km, même commune : 4 km, ailleurs : 8 km). Renseigner le quartier ou la position
            GPS des fournisseurs rend les suggestions plus justes.
          </p>
          <p className="text-ink-soft">Les fournisseurs désactivés et les produits marqués en rupture ne sont jamais suggérés.</p>
        </div>
      </Panel>
    </form>
  );
}
