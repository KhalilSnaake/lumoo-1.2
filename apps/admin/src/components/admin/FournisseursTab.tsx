// Onglet Fournisseurs : chez qui Lumoo achète, à quel prix, et les réglages des suggestions d'achat.
import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, WifiOff } from 'lucide-react';
import { apiGetDeliveryConfig, apiGetSupplierConfig, errorMessage } from '@lumoo/core';
import type { DeliveryDistrict, SupplierConfig } from '@lumoo/core';
import { Skeleton, SkeletonGroup } from '../Skeleton';
import { Button, EmptyState, FilterTabs, Page, PageHeader } from './ui';
import SuppliersSection, { SupplierForm } from './fournisseurs/SuppliersSection';
import ProductPricesSection from './fournisseurs/ProductPricesSection';
import SourcingSettingsSection from './fournisseurs/SourcingSettingsSection';

type Section = 'fournisseurs' | 'produits' | 'reglages';

export default function FournisseursTab() {
  const [section, setSection] = useState<Section>('fournisseurs');
  const [config, setConfig] = useState<SupplierConfig | null>(null);
  const [districts, setDistricts] = useState<DeliveryDistrict[]>([]);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [suppliers, delivery] = await Promise.all([
        apiGetSupplierConfig(),
        // Les quartiers servent à situer le fournisseur ; sans eux, on continue quand même.
        apiGetDeliveryConfig().catch(() => null),
      ]);
      setConfig(suppliers);
      if (delivery) setDistricts(delivery.districts);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorMessage(err, 'Les fournisseurs ne peuvent pas être chargés.'));
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <Page>
      <PageHeader
        title="Fournisseurs"
        count={config?.suppliers.length}
        description="Chez qui acheter chaque produit et à quel prix. Sur chaque commande, la console propose les fournisseurs les plus rentables selon l'adresse du client."
        actions={
          <>
            <Button icon={RefreshCw} onClick={() => void load()}>Actualiser</Button>
            <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>Nouveau fournisseur</Button>
          </>
        }
      />

      <div className="rounded-2xl border border-line bg-white px-1">
        <FilterTabs<Section>
          label="Partie de l'onglet Fournisseurs"
          value={section}
          onChange={setSection}
          options={[
            { value: 'fournisseurs', label: 'Fournisseurs et prix', count: config?.suppliers.length },
            { value: 'produits', label: 'Prix par produit' },
            { value: 'reglages', label: 'Réglages des suggestions' },
          ]}
        />
      </div>

      {error ? (
        <EmptyState icon={WifiOff} title="Fournisseurs indisponibles" message={error} action={<Button onClick={() => void load()}>Réessayer</Button>} />
      ) : !config ? (
        <SkeletonGroup label="Chargement des fournisseurs…" className="grid gap-5 xl:grid-cols-2">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </SkeletonGroup>
      ) : (
        <>
          {section === 'fournisseurs' && <SuppliersSection config={config} districts={districts} onChanged={() => void load()} onCreate={() => setCreating(true)} />}
          {section === 'produits' && <ProductPricesSection config={config} onChanged={() => void load()} />}
          {section === 'reglages' && <SourcingSettingsSection key={version} settings={config.settings} onSaved={() => void load()} />}
        </>
      )}

      {creating && (
        <SupplierForm supplier={null} districts={districts} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); void load(); }} />
      )}
    </Page>
  );
}
