// Onglet Livraison : frais par zone, créneaux, jours fermés, planning. Tout se règle ici, sans développeur.
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { apiGetDeliveryConfig, errorMessage } from '@lumoo/core';
import type { DeliveryConfig } from '@lumoo/core';
import { Skeleton, SkeletonGroup } from '../Skeleton';
import { Button, EmptyState, FilterTabs, Page, PageHeader } from './ui';
import SettingsSection from './livraison/SettingsSection';
import ZonesSection from './livraison/ZonesSection';
import SlotsSection from './livraison/SlotsSection';
import ClosuresSection from './livraison/ClosuresSection';
import PlanningSection from './livraison/PlanningSection';

type Section = 'reglages' | 'zones' | 'creneaux' | 'fermetures' | 'planning';

export default function LivraisonTab() {
  const [section, setSection] = useState<Section>('reglages');
  const [config, setConfig] = useState<DeliveryConfig | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setError('');
    try {
      setConfig(await apiGetDeliveryConfig());
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorMessage(err, 'Les réglages de livraison ne peuvent pas être chargés.'));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const withoutZone = config?.districts.filter((d) => d.delivery_zone_id == null).length;

  return (
    <Page>
      <PageHeader
        title="Livraison"
        description="Frais par quartier, livraison offerte, créneaux et jours fermés. Chaque changement s'applique tout de suite sur le site et l'application."
        actions={<Button icon={RefreshCw} onClick={() => void load()}>Actualiser</Button>}
      />

      <div className="rounded-2xl border border-line bg-white px-1">
        <FilterTabs<Section>
          label="Partie des réglages"
          value={section}
          onChange={setSection}
          options={[
            { value: 'reglages', label: 'Réglages' },
            { value: 'zones', label: 'Zones et quartiers', count: withoutZone || undefined },
            { value: 'creneaux', label: 'Créneaux', count: config?.slots.length },
            { value: 'fermetures', label: 'Jours fermés', count: config?.closures.length },
            { value: 'planning', label: 'Planning du jour' },
          ]}
        />
      </div>

      {error ? (
        <EmptyState icon={WifiOff} title="Livraison indisponible" message={error} action={<Button onClick={() => void load()}>Réessayer</Button>} />
      ) : !config ? (
        <SkeletonGroup label="Chargement des réglages de livraison…" className="grid gap-5 xl:grid-cols-2">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </SkeletonGroup>
      ) : (
        <>
          {/* `key` : le formulaire repart des valeurs enregistrées après chaque rechargement. */}
          {section === 'reglages' && <SettingsSection key={version} config={config} onSaved={() => void load()} />}
          {section === 'zones' && <ZonesSection config={config} onChanged={() => void load()} />}
          {section === 'creneaux' && <SlotsSection config={config} onChanged={() => void load()} />}
          {section === 'fermetures' && <ClosuresSection config={config} onChanged={() => void load()} />}
          {section === 'planning' && <PlanningSection />}
        </>
      )}
    </Page>
  );
}
