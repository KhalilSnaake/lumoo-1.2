// Modification d'un compte client ou administrateur, en deux étapes.
import { useState } from 'react';
import type { User, UserRole } from '@lumoo/core';
import { Field, FormModal, Input, PhoneField, Select, Textarea } from './form';

const CITIES = ['Bamako', 'Sikasso', 'Kayes', 'Ségou', 'Mopti', 'Gao', 'Tombouctou', 'Koulikoro'];

export default function UserForm({ user, busy, onSave, onClose }: {
  user: User;
  busy: boolean;
  onSave: (updates: Partial<User>) => void | Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(() => ({
    name: user.name,
    phone: user.phone,
    role: user.role,
    address: user.address ?? '',
    city: user.city ?? '',
    lat: user.gps_lat != null ? String(user.gps_lat) : '',
    lng: user.gps_lng != null ? String(user.gps_lng) : '',
  }));
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  // Ville enregistrée hors de la liste : gardée telle quelle.
  const cities = user.city && !CITIES.includes(user.city) ? [user.city, ...CITIES] : CITIES;

  const save = () => onSave({
    name: form.name.trim(),
    phone: form.phone.trim(),
    role: form.role,
    address: form.address.trim(),
    city: form.city.trim(),
    gps_lat: form.lat === '' ? null : Number(form.lat),
    gps_lng: form.lng === '' ? null : Number(form.lng),
  });

  return (
    <FormModal
      title={`Modifier ${user.name}`}
      editing
      submitLabel="Enregistrer"
      busy={busy}
      onSubmit={save}
      onClose={onClose}
      steps={[
        {
          title: 'Compte',
          content: (
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
              <Field id="user-name" label="Nom complet" required>
                <Input value={form.name} onChange={set('name')} minLength={2} maxLength={120} />
              </Field>
              <Field id="user-phone" label="Téléphone" required><PhoneField international value={form.phone} onChange={set('phone')} /></Field>
              <Field id="user-email" label="Adresse e-mail" hint="Elle ne peut pas être modifiée ici."><Input type="email" value={user.email} readOnly /></Field>
              <Field id="user-role" label="Rôle" required hint="Un livreur s'ajoute depuis l'onglet Livreurs.">
                <Select value={form.role} onChange={(v) => set('role')(v as UserRole)}>
                  <option value="client">Client</option>
                  <option value="admin">Administrateur</option>
                </Select>
              </Field>
            </div>
          ),
        },
        {
          title: 'Livraison',
          content: (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field id="user-city" label="Ville" className="col-span-2">
                <Select value={form.city} onChange={set('city')}>
                  <option value="">Choisir une ville</option>
                  {cities.map((city) => <option key={city} value={city}>{city}</option>)}
                </Select>
              </Field>
              <Field id="user-address" label="Adresse complète" className="col-span-2">
                <Textarea value={form.address} onChange={set('address')} minLength={5} maxLength={500} placeholder="Quartier, rue et point de repère" />
              </Field>
              <Field id="user-lat" label="Latitude GPS">
                <Input type="number" inputMode="decimal" min={-90} max={90} step="any" value={form.lat} onChange={set('lat')} check={!form.lat && !!form.lng && 'Renseignez aussi la latitude.'} />
              </Field>
              <Field id="user-lng" label="Longitude GPS">
                <Input type="number" inputMode="decimal" min={-180} max={180} step="any" value={form.lng} onChange={set('lng')} check={!form.lng && !!form.lat && 'Renseignez aussi la longitude.'} />
              </Field>
            </div>
          ),
        },
      ]}
    />
  );
}
