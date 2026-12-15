// Création et modification d'une publicité (une seule étape).
import { useState } from 'react';
import { apiUploadImage, errorMessage, useAds } from '@lumoo/core';
import type { Ad, AdPosition } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { CheckField, Field, FileField, FormModal, Input, Select } from './form';

export default function AdForm({ ad, onClose }: {
  /** Absente : création. */
  ad?: Ad;
  onClose: () => void;
}) {
  const { addAd, updateAd } = useAds();
  const { showToast } = useToast();
  const [form, setForm] = useState(() => ({
    title: ad?.title ?? '',
    image_url: ad?.image_url ?? '',
    link_url: ad?.link_url ?? '',
    position: ad?.position ?? ('middle' as AdPosition),
    active: ad?.active ?? true,
  }));
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const upload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      set('image_url')(await apiUploadImage('ad', file, file.name));
    } catch (err) {
      showToast(errorMessage(err, "L'image n'a pas pu être envoyée."), 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const values = { ...form, title: form.title.trim(), link_url: form.link_url.trim() };
      // En cas d'échec, l'erreur de l'API est affichée par AdsTab.
      const saved = ad ? await updateAd(ad.id, values) : await addAd(values as Omit<Ad, 'id' | 'created_at'>);
      if (!saved) return;
      showToast(ad ? 'Publicité mise à jour.' : 'Publicité créée.');
      onClose();
    } catch (err) {
      showToast(errorMessage(err, "La publicité n'a pas pu être enregistrée."), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      title={ad ? 'Modifier la publicité' : 'Nouvelle publicité'}
      editing={!!ad}
      submitLabel={ad ? 'Enregistrer' : 'Créer la publicité'}
      busy={saving}
      blocked={uploading}
      onSubmit={save}
      onClose={onClose}
      steps={[
        {
          title: 'Image',
          content: (
            <div className="grid gap-3 sm:gap-4">
              <FileField id="ad-image" label="Image" required kind="image" large maxMb={2} formats="1200 × 628 px, JPEG, PNG ou WebP" current={form.image_url} uploading={uploading} onFile={(f) => void upload(f)} />
              <Field id="ad-title" label="Titre" required>
                <Input value={form.title} onChange={set('title')} minLength={2} maxLength={150} placeholder="Ex. : Promo de la semaine" />
              </Field>
            </div>
          ),
        },
        {
          title: 'Affichage',
          content: (
            <div className="grid content-start gap-3 sm:gap-4">
              <Field id="ad-position" label="Emplacement" required>
                <Select value={form.position} onChange={(v) => set('position')(v as AdPosition)}>
                  <option value="top">Haut de page</option>
                  <option value="middle">Milieu de page</option>
                  <option value="footer">Bas de page</option>
                </Select>
              </Field>
              <Field id="ad-link" label="Lien au clic" hint="Laissez vide si l'image ne mène nulle part.">
                <Input type="url" pattern="https?://.+" value={form.link_url} onChange={set('link_url')} maxLength={500} placeholder="https://" />
              </Field>
              <CheckField id="ad-active" label="Visible dans la boutique" checked={form.active} onChange={set('active')} />
            </div>
          ),
        },
      ]}
    />
  );
}
