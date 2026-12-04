// Onglet Produits — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useRef, useEffect } from 'react';
import { useProducts, useCategories, apiUploadImage, errorMessage } from '@lumoo/core';
import type { Product } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { readSheet } from 'read-excel-file/browser';
import writeExcelFile, { getSheetData, type Column } from 'write-excel-file/browser';
import ProductImage from '../ProductImage';
import { SkeletonGroup, ProductCardSkeleton, repeat } from '../Skeleton';
import { Modal } from './shared';
import { Eye, EyeOff, FileDown, FileUp, Pencil, Star, Trash2 } from 'lucide-react';
import ActionButton from '../ActionButton';

export default function ProduitsTab() {
  const { products, addProduct, updateProduct, deleteProduct, loading: productsLoading } = useProducts();
  const { showToast } = useToast();
  const { categories, addCategory } = useCategories();

  // Infinite scroll
  const ITEMS_PER_PAGE = 15;
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && visibleCount < products.length) {
          setVisibleCount((prev) => Math.min(prev + ITEMS_PER_PAGE, products.length));
        }
      },
      { rootMargin: '200px' }
    );
    const sentinel = sentinelRef.current;
    if (sentinel) observer.observe(sentinel);
    return () => {
      if (sentinel) observer.unobserve(sentinel);
    };
  }, [visibleCount, products.length]);

  // Reset visible count when products change (e.g. after add/delete)
  useEffect(() => {
    setVisibleCount(ITEMS_PER_PAGE);
  }, [products.length]);

  const displayedProducts = products.slice(0, visibleCount);

  const [showAdd, setShowAdd] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Form states for adding
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState(0);
  const [promoPrice, setPromoPrice] = useState<number | null>(null);
  const [unit, setUnit] = useState('kg');

  const defaultCategory = categories.find(
    (c) => c.slug === 'alimentaire' || c.name.toLowerCase().trim() === 'alimentaire'
  );

  const [categoryId, setCategoryId] = useState<number | null>(defaultCategory?.id ?? null);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    if (!categoryId) setCategoryId(defaultCategory?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);

  // Synchroniser isPopular quand on édite un produit
  useEffect(() => {
    setIsPopular(editingProduct?.is_popular ?? false);
  }, [editingProduct]);

  const [imageUrl, setImageUrl] = useState('');
  const [labels, setLabels] = useState('');
  const [isPopular, setIsPopular] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Image trop lourde (max 2Mo)', 'error'); return; }
    setIsUploading(true);
    try {
      const publicUrl = await apiUploadImage('product', file, file.name);
      if (isEdit && editingProduct) { setEditingProduct({ ...editingProduct, image_url: publicUrl }); }
      else { setImageUrl(publicUrl); }
      showToast('Image téléchargée ✅');
    } catch (err) { showToast(errorMessage(err, "L'image n'a pas pu être envoyée."), 'error'); } finally { setIsUploading(false); }
  };

  const [stock, setStock] = useState(100);

  const ensureCategoryId = async (fallbackId: number | null | undefined) => {
    const trimmed = (newCategoryName || '').trim();

    if (trimmed) {
      const created = await addCategory({ name: trimmed });
      if (!created) throw new Error('Impossible de créer la catégorie');
      return created.id;
    }

    if (fallbackId) return fallbackId;

    // Aucun ID fourni : on prend la premi\u00e8re cat\u00e9gorie disponible, sinon la cat\u00e9gorie par d\u00e9faut
    if (categories.length > 0) return categories[0].id;

    // En dernier recours, on cr\u00e9e la cat\u00e9gorie par d\u00e9faut
    const created = await addCategory({ name: 'Alimentaire' });
    if (created) return created.id;
    throw new Error('Cat\u00e9gorie requise');
  };

  const handleCreate = async () => {
    if (!name || price <= 0 || !unit || !imageUrl) { showToast('Remplissez les champs obligatoires (*)', 'error'); return; }
    if (promoPrice !== null && (promoPrice <= 0 || promoPrice >= price)) {
      showToast('Le prix promo doit être supérieur à 0 et inférieur au prix normal.', 'error');
      return;
    }
    try {
      const resolvedCategoryId = await ensureCategoryId(categoryId);
      const p = await addProduct({
        name,
        description: desc || '',
        price,
        promo_price: promoPrice,
        unit,
        category_id: resolvedCategoryId,
        image_url: imageUrl,
        labels: labels || '',
        stock_quantity: stock,
        bgColor: 'white',
        inStock: true,
        published: true,
        is_popular: isPopular,
      } as any);
      if (p) {
        showToast('Produit ajouté ✅');
        setShowAdd(false);
        setName('');
        setPrice(0);
        setPromoPrice(null);
        setDesc('');
        setImageUrl('');
        setLabels('');
        setNewCategoryName('');
        setStock(100);
        setIsPopular(false);
        setCategoryId(defaultCategory?.id ?? null);
      }
    } catch (err: any) {
      showToast('Erreur : ' + err.message, 'error');
    }
  };

  const handleUpdate = async () => {
    if (!editingProduct) return;
    if (!editingProduct.name || editingProduct.price <= 0 || !editingProduct.unit) {
      showToast('Champs obligatoires manquants', 'error');
      return;
    }
    if (editingProduct.promo_price != null && (editingProduct.promo_price <= 0 || editingProduct.promo_price >= editingProduct.price)) {
      showToast('Le prix promo doit être supérieur à 0 et inférieur au prix normal.', 'error');
      return;
    }

    try {
      const resolvedCategoryId = await ensureCategoryId(editingProduct.category_id);
      const updates = {
        name: editingProduct.name,
        description: editingProduct.description,
        price: editingProduct.price,
        promo_price: editingProduct.promo_price ?? null,
        unit: editingProduct.unit,
        category_id: resolvedCategoryId,
        image_url: editingProduct.image_url,
        labels: editingProduct.labels,
        stock_quantity: editingProduct.stock_quantity,
        published: editingProduct.published,
        inStock: editingProduct.inStock,
        is_popular: isPopular,
      } as any;

      const p = await updateProduct(editingProduct.id, updates);
      if (p) {
        showToast('Produit mis à jour ✅');
        setEditingProduct(null);
        setNewCategoryName('');
        setIsPopular(false);
      } else {
        showToast('Erreur lors de la mise à jour', 'error');
      }
    } catch (err: any) {
      showToast('Erreur : ' + err.message, 'error');
    }
  };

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h3 className="font-bold text-gray-800">🍎 {products.length} produits</h3>
          <ActionButton icon={FileDown} label="Exporter Excel" tone="gray" onClick={handleExcelExport} />

          <input type="file" ref={excelInputRef} onChange={handleExcelImport} accept=".xlsx, .xls" className="hidden" aria-label="Fichier Excel à importer" />
          <ActionButton icon={FileUp} label="Importer Excel" tone="blue" onClick={() => excelInputRef.current?.click()} />
        </div>
        <button onClick={() => setShowAdd(true)} className="px-4 py-2 bg-green-600 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5"><svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 6v12m6-6H6" /></svg>Nouveau produit</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {productsLoading && products.length === 0 && (
          <SkeletonGroup label="Chargement des produits…" className="contents">
            {repeat(8, (i) => <ProductCardSkeleton key={i} />)}
          </SkeletonGroup>
        )}
        {displayedProducts.map(p => (
          <div key={p.id} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col">
            <div className="h-32 bg-gray-50 flex items-center justify-center relative overflow-hidden">
              <ProductImage src={p.image_url} thumbSrc={p.image_thumb_url} alt={p.name} fallbackSize="text-4xl" className="w-full h-full object-cover" />
              <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
                {p.labels?.split(',').map((label, idx) => {
                  const text = label.trim().toLowerCase();
                  if (!text) return null;
                  let icon = '✨';
                  if (text === 'top') icon = '🔥';
                  if (text === 'promo') icon = '🏷️';
                  if (text === 'bio') icon = '🌿';
                  if (text === 'local') icon = '🇲🇱';
                  return (
                    <span key={idx} className="bg-gray-900/70 text-white text-[7px] px-1.5 py-0.5 rounded uppercase font-black flex items-center gap-1">
                      <span>{icon}</span> {label.trim()}
                    </span>
                  );
                })}
              </div>
              {!p.published && <span className="absolute top-2 right-2 bg-red-600 text-white text-[8px] px-2 py-0.5 rounded-full uppercase font-bold">Masqué</span>}
              {p.is_popular && <span className="absolute top-2 right-2 bg-amber-500 text-white text-[8px] px-2 py-0.5 rounded-full uppercase font-bold flex items-center gap-1"><span>⭐</span> Populaire</span>}
            </div>
            <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
              <div>
                <h4 className="font-bold text-gray-800 text-sm truncate">{p.name}</h4>
                <p className="text-[10px] text-gray-400 line-clamp-2 mb-1 min-h-[2.5em]">{p.description}</p>
                <p className="text-xs text-gray-500 font-bold">
                  {p.promo_price != null && p.promo_price > 0 && p.promo_price < p.price
                    ? <><span className="text-red-600">{p.promo_price.toLocaleString()} F</span> <span className="text-gray-400 line-through">{p.price.toLocaleString()} F</span></>
                    : `${p.price.toLocaleString()} F`} / {p.unit}
                </p>
              </div>
              <div className="flex gap-1.5 pt-2 border-t border-gray-50">
                <button onClick={async () => {
                  try { await updateProduct(p.id, { published: !p.published }); }
                  catch (e: any) { showToast('Erreur : ' + (e?.message ?? e), 'error'); }
                }} aria-pressed={p.published !== false} className={`flex-1 min-h-11 inline-flex items-center justify-center gap-1 rounded-lg text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 ${p.published ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{p.published ? <Eye aria-hidden="true" className="h-4 w-4" /> : <EyeOff aria-hidden="true" className="h-4 w-4" />}{p.published ? 'Public' : 'Masqué'}</button>
                <button onClick={async () => {
                  try { await updateProduct(p.id, { is_popular: !p.is_popular }); }
                  catch (e: any) { showToast('Erreur : ' + (e?.message ?? e), 'error'); }
                }} aria-pressed={!!p.is_popular} className={`flex-1 min-h-11 inline-flex items-center justify-center gap-1 rounded-lg text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 ${p.is_popular ? 'bg-amber-50 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
                  <Star aria-hidden="true" className="h-4 w-4" fill={p.is_popular ? 'currentColor' : 'none'} /> Populaire
                </button>
                <ActionButton icon={Pencil} label={`Modifier ${p.name}`} tone="blue" iconOnly onClick={() => setEditingProduct(p)} />
                <ActionButton icon={Trash2} label={`Supprimer ${p.name}`} tone="red" iconOnly onClick={() => { if(confirm('Supprimer ce produit ?')) deleteProduct(p.id); }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Infinite scroll sentinel */}
      {visibleCount < products.length && (
        <div ref={sentinelRef} className="flex justify-center py-6">
          <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {visibleCount >= products.length && products.length > 0 && (
        <p className="text-center text-[10px] text-gray-400 font-bold py-4">Tous les produits sont chargés ({products.length})</p>
      )}

      {showAdd && (
        <Modal title="📦 Ajouter un produit" onClose={() => setShowAdd(false)} size="xl">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Colonne gauche : image + infos de base */}
              <div className="space-y-4">
                 <div onClick={() => fileInputRef.current?.click()} className={`relative h-48 overflow-hidden border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all ${imageUrl ? 'border-green-500 bg-green-50' : 'border-gray-200 bg-gray-50 hover:border-green-400'}`}>
                   <input type="file" ref={fileInputRef} onChange={(e) => handleFileUpload(e)} accept="image/*" className="hidden" />
                   {isUploading ? <div className="animate-spin w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full" /> :
                    imageUrl ? <img src={imageUrl} alt="" className="h-full object-contain p-2" /> : <p className="text-sm text-gray-400 text-center px-4">📸 Cliquez pour ajouter l'image *</p>}
                   {promoPrice !== null && promoPrice > 0 && promoPrice < price && (
                     <span className="absolute left-3 top-3 rounded-lg bg-red-700 px-2.5 py-1 text-[10px] font-black uppercase text-white shadow">
                       Promo
                     </span>
                   )}
                 </div>
                 <p className="text-[10px] text-gray-400 text-center leading-tight -mt-2">Recommandé : 300×300px (carré) • PNG, JPG, JPEG • Max 2Mo</p>
                 <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Nom du produit *</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Riz Premium 5kg" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Description</label>
                  <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="Décrivez le produit..." className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm h-28 resize-none" />
                </div>
              </div>

              {/* Colonne droite : prix, unité, catégorie, étiquettes, bouton */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Prix (FCFA) *</label>
                    <input type="number" min="1" step="1" value={price === 0 ? '' : price} onChange={e => setPrice(Number(e.target.value))} onFocus={(e) => price === 0 && (e.target.value = '')} placeholder="0" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm font-bold" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Unité *</label>
                    <input type="text" value={unit} onChange={e => setUnit(e.target.value)} placeholder="kg, sac..." className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm" />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-promo-price" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Prix promo (FCFA)</label>
                  <input
                    id="add-promo-price"
                    type="number"
                    min="1"
                    max={price > 1 ? price - 1 : undefined}
                    step="1"
                    value={promoPrice ?? ''}
                    onChange={e => setPromoPrice(e.target.value === '' ? null : Number(e.target.value))}
                    placeholder="Laisser vide sans promotion"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm font-bold"
                  />
                  <p className="mt-1 text-xs text-gray-500">Doit être inférieur au prix normal. Une étiquette rouge « Promo » s’affichera automatiquement.</p>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Catégorie *</label>
                  <select
                    value={categoryId ?? ''}
                    onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm focus:ring-2 focus:ring-green-500"
                  >
                    {categories.length === 0 && <option value="">-- Chargement catégories --</option>}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Ou créer une nouvelle catégorie</label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nom de la nouvelle catégorie"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm focus:ring-2 focus:ring-green-500"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">Si rempli, ce nom sera utilisé à la place du select ci-dessus.</p>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Stock initial</label>
                  <input type="number" value={stock} onChange={e => setStock(Number(e.target.value))} placeholder="100" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm" />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Étiquettes (séparées par des virgules)</label>
                  <input type="text" value={labels} onChange={e => setLabels(e.target.value)} placeholder="Ex: Top, Frais, Bio, Local" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm" />
                </div>

                <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <input
                    type="checkbox"
                    id="add-popular"
                    checked={isPopular}
                    onChange={e => setIsPopular(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <label htmlFor="add-popular" className="text-sm font-bold text-amber-800 cursor-pointer flex items-center gap-1.5">
                    <span>Rendre ce produit populaire</span>
                  </label>
                </div>

                <button onClick={handleCreate} disabled={!name || price <= 0 || !unit || !imageUrl || isUploading} className="w-full py-4 bg-green-600 text-white font-bold rounded-2xl shadow-lg disabled:opacity-50 hover:bg-green-700 transition-all active:scale-[0.98]">Ajouter le produit</button>
              </div>
           </div>
        </Modal>
      )}

      {editingProduct && (
        <Modal title={`✏️ Modifier : ${editingProduct.name}`} onClose={() => setEditingProduct(null)} size="xl">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Colonne gauche : image + infos principales */}
              <div className="space-y-4">
                <div onClick={() => editFileInputRef.current?.click()} className="h-48 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer border-blue-400 bg-blue-50/50 overflow-hidden relative group">
                  <input type="file" ref={editFileInputRef} onChange={(e) => handleFileUpload(e, true)} accept="image/*" className="hidden" />
                  {isUploading ? <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full" /> :
                   <img src={editingProduct.image_url} alt="" className="h-full object-contain p-2" />}
                  {editingProduct.promo_price != null && editingProduct.promo_price > 0 && editingProduct.promo_price < editingProduct.price && (
                    <span className="absolute left-3 top-3 rounded-lg bg-red-700 px-2.5 py-1 text-[10px] font-black uppercase text-white shadow">
                      Promo
                    </span>
                  )}
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all rounded-2xl"><span className="text-white text-xs font-bold bg-gray-900/50 px-3 py-1 rounded-full">Changer l'image</span></div>
                </div>
                <p className="text-[10px] text-gray-400 text-center leading-tight -mt-2">Recommandé : 300×300px (carré) • PNG, JPG, JPEG • Max 2Mo</p>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Nom du produit *</label>
                  <input type="text" value={editingProduct.name} onChange={e => setEditingProduct({...editingProduct, name: e.target.value})} placeholder="Nom *" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Description</label>
                  <textarea value={editingProduct.description} onChange={e => setEditingProduct({...editingProduct, description: e.target.value})} placeholder="Courte description" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm h-28 resize-none" />
                </div>
              </div>

              {/* Colonne droite : prix, unité, catégorie, stock, étiquettes, bouton */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Prix (FCFA) *</label>
                    <input type="number" min="1" step="1" value={editingProduct.price} onChange={e => setEditingProduct({...editingProduct, price: Number(e.target.value)})} placeholder="0" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-bold" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Unité *</label>
                    <input type="text" value={editingProduct.unit} onChange={e => setEditingProduct({...editingProduct, unit: e.target.value})} placeholder="kg, sac..." className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-promo-price" className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Prix promo (FCFA)</label>
                  <input
                    id="edit-promo-price"
                    type="number"
                    min="1"
                    max={editingProduct.price > 1 ? editingProduct.price - 1 : undefined}
                    step="1"
                    value={editingProduct.promo_price ?? ''}
                    onChange={e => setEditingProduct({
                      ...editingProduct,
                      promo_price: e.target.value === '' ? null : Number(e.target.value),
                    })}
                    placeholder="Laisser vide sans promotion"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                  />
                  <p className="mt-1 text-xs text-gray-500">Doit être inférieur au prix normal. Laissez vide pour retirer la promotion.</p>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Catégorie *</label>
                  <select
                    value={editingProduct.category_id ?? ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category_id: e.target.value ? Number(e.target.value) : null })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    {categories.length === 0 && <option value="">-- Chargement catégories --</option>}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Ou créer une nouvelle catégorie</label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nom de la nouvelle catégorie"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Stock</label>
                  <input type="number" value={editingProduct.stock_quantity ?? 0} onChange={e => setEditingProduct({...editingProduct, stock_quantity: Number(e.target.value)})} placeholder="100" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Étiquettes (séparées par des virgules)</label>
                  <input type="text" value={editingProduct.labels || ''} onChange={e => setEditingProduct({ ...editingProduct, labels: e.target.value })} placeholder="Ex: Top, Frais, Bio" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                </div>

                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <input
                    type="checkbox"
                    id="edit-published"
                    checked={editingProduct.published ?? false}
                    onChange={e => setEditingProduct({...editingProduct, published: e.target.checked})}
                    className="w-4 h-4"
                  />
                  <label htmlFor="edit-published" className="text-sm font-bold text-gray-700 cursor-pointer">Produit publié (visible sur le site)</label>
                </div>

                <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <input
                    type="checkbox"
                    id="edit-popular"
                    checked={isPopular}
                    onChange={e => setIsPopular(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <label htmlFor="edit-popular" className="text-sm font-bold text-amber-800 cursor-pointer flex items-center gap-1.5">
                    <span>Rendre ce produit populaire</span>
                  </label>
                </div>

                <button onClick={handleUpdate} disabled={isUploading} className="w-full py-4 bg-blue-600 text-white font-bold rounded-2xl shadow-lg disabled:opacity-50 hover:bg-blue-700 transition-all active:scale-[0.98]">Enregistrer les modifications</button>
              </div>
           </div>
        </Modal>
      )}
    </div>
  );
}
