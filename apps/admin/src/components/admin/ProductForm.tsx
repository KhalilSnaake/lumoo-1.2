// Création et modification d'un produit, en trois étapes.
import { useState } from 'react';
import { apiUploadImage, errorMessage, useCategories, useProducts } from '@lumoo/core';
import type { Product } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { CheckField, Field, FileField, FormModal, Input, Select, Textarea } from './form';

export default function ProductForm({ product, onClose }: {
  /** Absent : création. */
  product?: Product;
  onClose: () => void;
}) {
  const { addProduct, updateProduct } = useProducts();
  const { categories, addCategory } = useCategories();
  const { showToast } = useToast();
  const [form, setForm] = useState(() => ({
    name: product?.name ?? '',
    description: product?.description ?? '',
    imageUrl: product?.image_url ?? '',
    price: product ? String(product.price) : '',
    promoPrice: product?.promo_price != null ? String(product.promo_price) : '',
    unit: product?.unit ?? 'kg',
    stock: String(product ? product.stock_quantity ?? 0 : 100),
    categoryId: product?.category_id ? String(product.category_id) : '',
    newCategory: '',
    labels: product?.labels ?? '',
    published: product ? product.published ?? false : true,
    popular: product?.is_popular ?? false,
  }));
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Nouveau produit : « Alimentaire » proposé d'office, tant qu'on n'a rien choisi.
  const [categoryTouched, setCategoryTouched] = useState(false);
  const suggested = product || categoryTouched ? undefined : categories.find((c) => c.slug === 'alimentaire' || c.name.toLowerCase().trim() === 'alimentaire');
  const categoryId = form.categoryId || (suggested ? String(suggested.id) : '');
  const newCategory = form.newCategory.trim();
  const price = Number(form.price);

  const upload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      set('imageUrl')(await apiUploadImage('product', file, file.name));
    } catch (err) {
      showToast(errorMessage(err, "L'image n'a pas pu être envoyée."), 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      let category = Number(categoryId);
      if (newCategory) {
        const created = await addCategory({ name: newCategory });
        if (!created) throw new Error("La catégorie n'a pas pu être créée.");
        category = created.id;
      }
      const values = {
        name: form.name.trim(),
        description: form.description,
        price,
        promo_price: form.promoPrice === '' ? null : Number(form.promoPrice),
        unit: form.unit.trim(),
        category_id: category,
        image_url: form.imageUrl,
        labels: form.labels,
        stock_quantity: Number(form.stock),
        published: form.published,
        is_popular: form.popular,
      };
      const saved = product
        ? await updateProduct(product.id, { ...values, inStock: product.inStock })
        : await addProduct({ ...values, bgColor: 'white', inStock: true });
      if (!saved) throw new Error("Le produit n'a pas pu être enregistré.");
      showToast(product ? 'Produit mis à jour.' : 'Produit ajouté.');
      onClose();
    } catch (err) {
      showToast(errorMessage(err, "Le produit n'a pas pu être enregistré."), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      title={product ? `Modifier ${product.name}` : 'Nouveau produit'}
      editing={!!product}
      submitLabel={product ? 'Enregistrer' : 'Ajouter le produit'}
      busy={saving}
      blocked={uploading}
      onSubmit={save}
      onClose={onClose}
      steps={[
        {
          title: 'Présentation',
          content: (
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-[240px_1fr]">
              <FileField id="product-image" label="Photo" required kind="image" large maxMb={2} formats="Carrée, JPEG, PNG ou WebP" current={form.imageUrl} uploading={uploading} onFile={(f) => void upload(f)} />
              <div className="grid content-start gap-3 sm:gap-4">
                <Field id="product-name" label="Nom du produit" required>
                  <Input value={form.name} onChange={set('name')} minLength={2} maxLength={150} placeholder="Ex. : Riz Premium 5 kg" />
                </Field>
                <Field id="product-description" label="Description">
                  <Textarea value={form.description} onChange={set('description')} maxLength={5000} rows={3} placeholder="Origine, qualité, conseils d'utilisation" />
                </Field>
              </div>
            </div>
          ),
        },
        {
          title: 'Prix et stock',
          content: (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field id="product-price" label="Prix" required className="col-span-2 sm:col-span-1">
                <Input type="number" inputMode="numeric" min={1} max={100000000} step={1} value={form.price} onChange={set('price')} suffix="FCFA" />
              </Field>
              <Field id="product-promo" label="Prix promo" className="col-span-2 sm:col-span-1" hint="Laissez vide s'il n'y a pas de promotion.">
                <Input type="number" inputMode="numeric" min={1} step={1} value={form.promoPrice} onChange={set('promoPrice')} suffix="FCFA" check={form.promoPrice !== '' && Number(form.promoPrice) >= price && 'Le prix promo doit être inférieur au prix normal.'} />
              </Field>
              <Field id="product-unit" label="Vendu par" required>
                <Input value={form.unit} onChange={set('unit')} maxLength={50} placeholder="kg, sac, pièce" />
              </Field>
              <Field id="product-stock" label="Stock" required>
                <Input type="number" inputMode="numeric" min={0} max={1000000} step={1} value={form.stock} onChange={set('stock')} />
              </Field>
            </div>
          ),
        },
        {
          title: 'Classement',
          content: (
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
              <Field id="product-category" label="Catégorie" required={!newCategory}>
                <Select value={newCategory ? '' : categoryId} onChange={(v) => { setCategoryTouched(true); set('categoryId')(v); }} disabled={!!newCategory} className="disabled:cursor-not-allowed disabled:bg-slate-50">
                  <option value="">{newCategory ? 'Nouvelle catégorie' : 'Choisir une catégorie'}</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field id="product-new-category" label="Ou nouvelle catégorie">
                <Input value={form.newCategory} onChange={set('newCategory')} minLength={2} maxLength={100} placeholder="Nom à créer" />
              </Field>
              <Field id="product-labels" label="Étiquettes" hint="Séparées par des virgules." className="sm:col-span-2">
                <Input value={form.labels} onChange={set('labels')} maxLength={255} placeholder="Ex. : Top, Frais, Bio, Local" />
              </Field>
              <CheckField id="product-published" label="Visible dans la boutique" checked={form.published} onChange={set('published')} />
              <CheckField id="product-popular" label="Produit populaire" checked={form.popular} onChange={set('popular')} />
            </div>
          ),
        },
      ]}
    />
  );
}
