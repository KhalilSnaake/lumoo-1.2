import type { LivreurDetails, LivreurUpdateInput, RegisterInput, User } from '../types/auth';
import { http, ApiError, type Wrapped } from '../lib/http';
import { toUser } from './mappers';

/* eslint-disable @typescript-eslint/no-explicit-any */

// Livreurs et leur dossier d'identité (admin uniquement, vérifié par l'API).
// Les pièces d'identité sont stockées dans un espace privé : elles ne sont consultables
// que par des liens temporaires générés par l'API.

/** Admin : création d'un compte (client, livreur ou admin) sans passer par l'inscription. */
export async function apiCreateUserAsAdmin(input: RegisterInput): Promise<User> {
  const res = await http.post<Wrapped<any>>('/admin/users', {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    password: input.password,
    role: input.role ?? 'client',
    address: input.address,
  });
  return toUser(res.data);
}

function appendDetails(form: FormData, d: LivreurDetails): void {
  form.append('guarantor_name', d.guarantorName);
  form.append('guarantor_address', d.guarantorAddress);
  form.append('guarantor_phone', d.guarantorPhone);
  form.append('guarantor_consent', d.guarantorConsent ? '1' : '0');
  if (d.profilePhoto) form.append('profile_photo', d.profilePhoto, d.profilePhoto.name);
  if (d.identityDocument) form.append('identity_document', d.identityDocument, d.identityDocument.name);
  if (d.guarantorIdentityDocument) {
    form.append('guarantor_identity_document', d.guarantorIdentityDocument, d.guarantorIdentityDocument.name);
  }
}

/** Admin : création d'un livreur avec son dossier d'identité, en une seule requête. */
export async function apiCreateCourier(input: RegisterInput, details: LivreurDetails): Promise<User> {
  const form = new FormData();
  form.append('name', input.name.trim());
  form.append('email', input.email.trim().toLowerCase());
  form.append('phone', input.phone.trim());
  form.append('password', input.password);
  form.append('address', input.address ?? '');
  appendDetails(form, details);
  const res = await http.post<Wrapped<any>>('/admin/couriers', form);
  return toUser(res.data);
}

/**
 * Admin : modification d'un livreur. Envoi en POST + `_method=PATCH` car PHP ne lit pas
 * les fichiers d'un vrai PATCH multipart.
 */
export async function apiUpdateCourier(id: string, input: LivreurUpdateInput): Promise<User> {
  const form = new FormData();
  form.append('_method', 'PATCH');
  form.append('name', input.name.trim());
  form.append('email', input.email.trim().toLowerCase());
  form.append('phone', input.phone.trim());
  form.append('address', input.address);
  if (input.password) form.append('password', input.password);
  appendDetails(form, input);
  const res = await http.post<Wrapped<any>>(`/admin/couriers/${id}`, form);
  return toUser(res.data);
}

export interface LivreurVerification {
  guarantorName: string;
  guarantorPhone: string;
  guarantorAddress: string;
  guarantorConsent: boolean;
  /** Liens temporaires (quelques minutes) vers les pièces d'identité, ou null. */
  identityDocument: { url: string; isPdf: boolean } | null;
  guarantorIdentityDocument: { url: string; isPdf: boolean } | null;
}

function toDocument(d: any): { url: string; isPdf: boolean } | null {
  return d?.url ? { url: d.url, isPdf: !!d.is_pdf } : null;
}

/** Dossier d'identité du livreur, ou null s'il n'a pas encore été rempli. */
export async function apiGetLivreurVerification(livreurId: string): Promise<LivreurVerification | null> {
  try {
    const res = await http.get<Wrapped<any>>(`/admin/couriers/${livreurId}/verification`);
    const d = res.data;
    return {
      guarantorName: d.guarantor_name ?? '',
      guarantorPhone: d.guarantor_phone ?? '',
      guarantorAddress: d.guarantor_address ?? '',
      guarantorConsent: !!d.guarantor_consent,
      identityDocument: toDocument(d.identity_document),
      guarantorIdentityDocument: toDocument(d.guarantor_identity_document),
    };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}
