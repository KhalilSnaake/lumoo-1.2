// Onglet Produits — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useRef } from 'react';
import { useProducts, useCategories, errorMessage } from '@lumoo/core';
import type { Product } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { readSheet } from 'read-excel-file/browser';
import writeExcelFile, { getSheetData, type Column } from 'write-excel-file/browser';
import ProductImage from '../ProductImage';
import { cn } from '../../utils/cn';
import { Skeleton, SkeletonGroup, repeat } from '../Skeleton';
import { useConfirm, type TabParams } from './console';
import ProductForm from './ProductForm';
import { Button, EmptyState, fieldClass, FilterTabs, fmtMoney, Page, PageHeader, Pagination, SearchField, tdClass, thClass } from './ui';
import { FileDown, FileUp, PackageSearch, Pencil, Plus, Star, Trash2 } from 'lucide-react';

const PAGE_SIZE = 20;
type Filter = 'all' | 'published' | 'hidden' | 'promo' | 'popular' | 'sold_out';
const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const isPromo = (p: Product) => p.promo_price != null && p.promo_price > 0 && p.promo_price < p.price;
const FILTERS: { value: Filter; label: string; test: (p: Product) => boolean }[] = [
  { value: 'all', label: 'Tous', test: () => true },
  { value: 'published', label: 'En ligne', test: (p) => p.published !== false },
  { value: 'hidden', label: 'Masqués', test: (p) => p.published === false },
  { value: 'promo', label: 'En promo', test: isPromo },
  { value: 'popular', label: 'Populaires', test: (p) => !!p.is_popular },
  { value: 'sold_out', label: 'En rupture', test: (p) => p.inStock === false },
];

export default function ProduitsTab({ params }: { params: TabParams }) {
  const { products, addProduct, updateProduct, deleteProduct, loading: productsLoading } = useProducts();
  const { showToast } = useToast();
  const { categories, addCategory } = useCategories();

  const confirm = useConfirm();

  const [filter, setFilter] = useState<Filter>(params.soldOut ? 'sold_out' : 'all');
  const [search, setSearch] = useState(params.search ?? '');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState<number | null>(null);

  const query = normalize(search.trim());
  const matching = products.filter((p) =>
    (!query || normalize(p.name).includes(query)) && (!categoryFilter || String(p.category_id) === categoryFilter));
  const filtered = matching.filter(FILTERS.find((f) => f.value === filter)!.test);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const displayedProducts = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const categoryLabel = (p: Product) => categories.find((c) => c.id === p.category_id)?.name ?? 'Sans catégorie';

  const toggle = async (p: Product, changes: Partial<Product>, message: string) => {
    if (pendingId) return;
    setPendingId(p.id);
    try {
      await updateProduct(p.id, changes);
      showToast(message);
    } catch (err) {
      showToast(errorMessage(err, "Le produit n'a pas pu être modifié."), 'error');
    } finally {
      setPendingId(null);
    }
  };

  const remove = async (p: Product) => {
    if (!(await confirm({ title: `Supprimer « ${p.name} » ?`, message: "Il disparaîtra de la boutique. Pour le retirer un moment, masquez-le plutôt.", confirmLabel: 'Supprimer', danger: true }))) return;
    try {
      await deleteProduct(p.id);
      showToast('Produit supprimé.');
    } catch (err) {
      showToast(errorMessage(err, "Le produit n'a pas pu être supprimé."), 'error');
    }
  };

  const [showAdd, setShowAdd] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const handleExcelExport = async () => {
    try {
      const columns: Column<Product>[] = [
        { header: { value: 'Nom', fontWeight: 'bold' }, cell: product => ({ value: product.name }), width: 20 },
        { header: { value: 'Description', fontWeight: 'bold' }, cell: product => ({ value: product.description }), width: 30 },
        { header: { value: 'Prix', fontWeight: 'bold' }, cell: product => ({ value: product.price }), width: 10 },
        { header: { value: 'Unité', fontWeight: 'bold' }, cell: product => ({ value: product.unit }), width: 10 },
        {
          header: { value: 'Catégorie', fontWeight: 'bold' },
          cell: product => ({ value: typeof product.category === 'string' ? product.category : (product.category?.name ?? product.category?.slug ?? '') }),
          width: 15,
        },
        { header: { value: 'Image URL', fontWeight: 'bold' }, cell: product => ({ value: product.image_url }), width: 30 },
        { header: { value: 'Étiquettes', fontWeight: 'bold' }, cell: product => ({ value: product.labels }), width: 20 },
        { header: { value: 'Prix promo', fontWeight: 'bold' }, cell: product => ({ value: product.promo_price ?? '' }), width: 12 },
      ];

      const sheetData = getSheetData(products, columns);
      await writeExcelFile(sheetData, { sheet: 'Produits', columns }).toFile(
        `lumoo_catalogue_${new Date().toISOString().split('T')[0]}.xlsx`
      );
      
      showToast('Export Excel réussi ! 📊');
    } catch (err) {
      showToast('Erreur lors de l\'export ❌', 'error');
    }
  };

  const normalizeCategoryNameFromExcel = (raw: any) => {
    const v = String(raw || '').toLowerCase().trim();
    if (!v) return 'alimentaire';
    if (v.includes('legume') || v.includes('légume') || v.includes('légumes') || v.includes('veget')) return 'legumes';
    if (v.includes('aliment') || v.includes('food') || v.includes('fruit')) return 'alimentaire';
    // fallback: use raw as-is (trim accents/spaces handled by backend slug generation)
    return (raw ? String(raw).trim() : 'alimentaire') || 'alimentaire';
  };

  const findOrCreateCategoryId = async (raw: any) => {
    const nameGuess = normalizeCategoryNameFromExcel(raw);
    const existing =
      categories.find((c) => c.slug === nameGuess) ||
      categories.find((c) => c.name.toLowerCase().trim() === nameGuess.toLowerCase().trim());

    if (existing) return existing.id;

    const created = await addCategory({ name: nameGuess });
    if (!created) throw new Error('Impossible de créer la catégorie depuis Excel');
    return created.id;
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // read-excel-file v9 : readSheet renvoie les lignes de la 1re feuille (le défaut renvoie la liste des feuilles).
      const rows = await readSheet(file) as any[];
      if (!rows || rows.length <= 1) {
        showToast('Fichier Excel vide ou invalide', 'error');
        return;
      }

      const dataRows = rows.slice(1);
      let count = 0;

      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const name = row[0];
        const desc = row[1];
        const price = row[2];
        const unit = row[3];
        const excelCategory = row[4];
        const imageUrl = row[5];
        const labels = row[6];
        const promoPrice = row[7] === null || row[7] === undefined || row[7] === '' ? null : Number(row[7]);

        if (name && price) {
          if (promoPrice !== null && (!Number.isFinite(promoPrice) || promoPrice <= 0 || promoPrice >= Number(price))) {
            throw new Error(`Prix promo invalide à la ligne ${i + 2} : il doit être supérieur à 0 et inférieur au prix.`);
          }
          const resolvedCategoryId = await findOrCreateCategoryId(excelCategory);

          await addProduct({
            name: String(name),
            description: desc ? String(desc) : '',
            price: Number(price),
            promo_price: promoPrice,
            unit: unit ? String(unit) : 'kg',
            category_id: resolvedCategoryId,
            image_url: imageUrl
              ? String(imageUrl)
              : 'https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=300&h=300&fit=crop',
            labels: labels ? String(labels) : '',
            stock_quantity: 100,
            bgColor: 'white',
            inStock: true,
            published: true,
          } as any);

          count++;
        }
      }
      showToast(`${count} produits importés ! ✅`);
    } catch (err: any) {
      console.error(err);
      showToast('Erreur importation Excel ❌', 'error');
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const priceOf = (p: Product) => isPromo(p)
    ? <><span className="font-extrabold text-brand-raspberry">{fmtMoney(p.promo_price!)}</span> <s className="text-xs text-ink-soft">{fmtMoney(p.price)}</s></>
    : <span className="font-extrabold">{fmtMoney(p.price)}</span>;

  const rowActions = (p: Product) => (
    <div className="flex items-center justify-end gap-0.5">
      <button
        type="button"
        onClick={() => void toggle(p, { is_popular: !p.is_popular }, p.is_popular ? 'Retiré des produits populaires.' : 'Ajouté aux produits populaires.')}
        aria-pressed={!!p.is_popular}
        aria-label={`${p.name} : produit populaire`}
        title={p.is_popular ? 'Retirer des populaires' : 'Mettre en populaire'}
        className={cn('flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl hover:bg-slate-100', p.is_popular ? 'text-amber-600' : 'text-ink-soft')}
      >
        <Star aria-hidden="true" className="h-[18px] w-[18px]" fill={p.is_popular ? 'currentColor' : 'none'} />
      </button>
      <button type="button" onClick={() => setEditingProduct(p)} aria-label={`Modifier ${p.name}`} title="Modifier" className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-ink hover:bg-slate-100">
        <Pencil aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <button type="button" onClick={() => void remove(p)} aria-label={`Supprimer ${p.name}`} title="Supprimer" className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-error hover:bg-red-50">
        <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
    </div>
  );

  const onlineSwitch = (p: Product) => (
    <button
      type="button"
      role="switch"
      aria-checked={p.published !== false}
      aria-label={`${p.name} visible sur le site`}
      disabled={pendingId === p.id}
      onClick={() => void toggle(p, { published: p.published === false }, p.published === false ? 'Produit en ligne.' : 'Produit masqué.')}
      className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold disabled:opacity-50"
    >
      <span aria-hidden="true" className={cn('relative h-6 w-10 rounded-full transition-colors', p.published !== false ? 'bg-primary' : 'bg-slate-300')}>
        <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', p.published !== false && 'translate-x-4')} />
      </span>
      {p.published !== false ? 'En ligne' : 'Masqué'}
    </button>
  );

  const thumb = (p: Product) => (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
      <ProductImage src={p.image_url} thumbSrc={p.image_thumb_url} alt="" fallbackSize="text-xl" className="h-full w-full object-contain" />
    </span>
  );

  return (
    <Page>
      <PageHeader
        title="Produits"
        count={products.length}
        description="Prix, promotions, visibilité : chaque changement est aussitôt en ligne."
        actions={
          <>
            <input type="file" ref={excelInputRef} onChange={handleExcelImport} accept=".xlsx, .xls" className="hidden" aria-label="Fichier Excel à importer" />
            <Button icon={FileUp} onClick={() => excelInputRef.current?.click()}>Importer Excel</Button>
            <Button icon={FileDown} onClick={handleExcelExport}>Exporter Excel</Button>
            <Button variant="primary" icon={Plus} onClick={() => setShowAdd(true)}>Nouveau produit</Button>
          </>
        }
      />

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="border-b border-line px-1">
          <FilterTabs<Filter>
            label="Produits affichés"
            value={filter}
            onChange={(v) => { setFilter(v); setPage(1); }}
            options={FILTERS.map(({ value, label, test }) => ({ value, label, count: matching.filter(test).length }))}
          />
        </div>
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          <SearchField value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Rechercher un produit" className="min-w-[200px] flex-1" />
          <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} aria-label="Catégorie" className={fieldClass}>
            <option value="">Toutes les catégories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {productsLoading && products.length === 0 ? (
          <SkeletonGroup label="Chargement des produits…" className="space-y-3 p-4">{repeat(8, (i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</SkeletonGroup>
        ) : filtered.length === 0 ? (
          <EmptyState icon={PackageSearch} title="Aucun produit ici" message={products.length ? 'Essayez une autre recherche ou un autre filtre.' : 'Ajoutez votre premier produit.'} />
        ) : (
          <>
            <table className="hidden w-full text-sm xl:table">
              <thead className="border-b border-line bg-slate-50">
                <tr>
                  <th className={thClass}>Produit</th>
                  <th className={cn(thClass, 'hidden xl:table-cell')}>Catégorie</th>
                  <th className={thClass}>Prix</th>
                  <th className={cn(thClass, 'hidden min-[1400px]:table-cell')}>Étiquettes</th>
                  <th className={thClass}>Sur le site</th>
                  <th className={thClass}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {displayedProducts.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-slate-50">
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        {thumb(p)}
                        <div className="min-w-0">
                          <button type="button" onClick={() => setEditingProduct(p)} className="block max-w-[300px] cursor-pointer truncate text-left font-bold hover:underline">{p.name}</button>
                          <span className="text-xs text-ink-soft">{p.unit}{p.inStock === false && <span className="ml-2 font-bold text-error">En rupture</span>}</span>
                        </div>
                      </div>
                    </td>
                    <td className={cn(tdClass, 'hidden xl:table-cell')}>{categoryLabel(p)}</td>
                    <td className={cn(tdClass, 'whitespace-nowrap tabular-nums')}>{priceOf(p)}</td>
                    <td className={cn(tdClass, 'hidden text-ink-soft min-[1400px]:table-cell')}>{p.labels || '–'}</td>
                    <td className={tdClass}>{onlineSwitch(p)}</td>
                    <td className={tdClass}>{rowActions(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line xl:hidden">
              {displayedProducts.map((p) => (
                <li key={p.id} className="p-4">
                  <div className="flex items-center gap-3">
                    {thumb(p)}
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-bold">{p.name}</p>
                      <p className="text-ink-soft">{priceOf(p)} / {p.unit}</p>
                      {p.inStock === false && <p className="text-xs font-bold text-error">En rupture</p>}
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between">{onlineSwitch(p)}{rowActions(p)}</div>
                </li>
              ))}
            </ul>
          </>
        )}
        <Pagination page={currentPage} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} itemLabel={filtered.length > 1 ? 'produits' : 'produit'} onChange={setPage} />
      </section>

      {showAdd && <ProductForm onClose={() => setShowAdd(false)} />}
      {editingProduct && <ProductForm product={editingProduct} onClose={() => setEditingProduct(null)} />}
    </Page>
  );
}
