import type { User, RegisterInput, SavedAddressInput } from '../types/auth';
import { getConfig } from '../lib/config';
import { http, ApiError, type Wrapped } from '../lib/http';
import { clearToken, getDeviceTrust, setDeviceTrust, setToken } from '../lib/tokenStore';
import { toUser } from './mappers';
import { normalizePhone } from './phone';

// Comptes et sessions — API Laravel Sanctum.
// Web (mode 'cookie') : la session vit dans un cookie HttpOnly posé par Laravel.
// Mobile (mode 'token') : on envoie `device_name`, Laravel renvoie un jeton personnel.

type AuthResponse = { user: Record<string, unknown>; token?: string; device_trust?: string };

async function storeSession(res: AuthResponse): Promise<User> {
  if (res.token) await setToken(res.token);
  if (res.device_trust) await setDeviceTrust(res.device_trust);
  return toUser(res.user);
}

function deviceField(): { device_name?: string } {
  const { authMode, deviceName } = getConfig();
  return authMode === 'token' ? { device_name: deviceName ?? 'mobile' } : {};
}

/**
 * Connexion par identifiant + mot de passe. `identifier` = e-mail OU numéro de téléphone (un numéro
 * ne marche que s'il a été vérifié par code sur le compte). Renvoie null si l'identifiant ou le
 * mot de passe est incorrect.
 */
export async function apiLogin(identifier: string, password: string): Promise<User | null> {
  const login = identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.trim();
  try {
    // Mobile : preuve « appareil connu » (voir tokenStore) ; le site l'envoie par cookie.
    const deviceTrust = getConfig().authMode === 'token' ? await getDeviceTrust() : null;
    const res = await http.post<AuthResponse>('/auth/login', {
      login,
      password,
      ...deviceField(),
      ...(deviceTrust ? { device_trust: deviceTrust } : {}),
    });
    return storeSession(res);
  } catch (err) {
    // 422 = identifiants incorrects (message générique côté API, sans dire lequel est faux).
    if (err instanceof ApiError && err.status === 422 && (err.fieldErrors.login || err.fieldErrors.email)) return null;
    throw err;
  }
}

/**
 * Connexion par code reçu sur WhatsApp (demandé avant par `apiSendPhoneVerificationCode`).
 * Ouvre le compte dont ce numéro est vérifié, ou en crée un (client, sans e-mail) ; `name` ne sert
 * qu'à la création. Code faux : ApiError 422 sur `code` (avec les essais restants dans le message).
 */
export async function apiLoginWithPhoneCode(phone: string, code: string, name?: string): Promise<User> {
  const res = await http.post<AuthResponse>('/auth/phone/login', {
    phone: normalizePhone(phone),
    code: code.trim(),
    name: name?.trim() || undefined,
    ...deviceField(),
  });
  return storeSession(res);
}

/**
 * Le client connecté vérifie son numéro (profil). Si un compte créé par code avait ce numéro,
 * ses commandes sont rattachées à ce compte. Erreurs : 422 sur `code` ou sur `phone`.
 */
export async function apiVerifyOwnPhone(phone: string, code: string): Promise<User> {
  const res = await http.post<Wrapped<Record<string, unknown>>>('/auth/me/phone', {
    phone: normalizePhone(phone),
    code: code.trim(),
  });
  return toUser(res.data);
}

export async function apiRegister(
  input: RegisterInput,
): Promise<{ user: User | null; needsConfirmation: boolean }> {
  // Le rôle n'est jamais envoyé : l'API crée toujours un compte « client ».
  const res = await http.post<AuthResponse & { needs_confirmation?: boolean }>('/auth/register', {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    password: input.password,
    password_confirmation: input.password,
    address: input.address,
    ...deviceField(),
  });
  if (res.needs_confirmation) return { user: null, needsConfirmation: true };
  return { user: await storeSession(res), needsConfirmation: false };
}

export async function apiLogout(): Promise<void> {
  try {
    await http.post('/auth/logout');
  } catch {
    // Session déjà expirée côté serveur : on nettoie quand même côté appareil.
  } finally {
    await clearToken();
  }
}

/** Utilisateur connecté, ou null si personne n'est connecté. */
export async function apiGetCurrentUser(): Promise<User | null> {
  try {
    const res = await http.get<Wrapped<Record<string, unknown>>>('/auth/me', { retries: 1 });
    return toUser(res.data);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 423)) {
      await clearToken();
      return null;
    }
    throw err;
  }
}

/** Profil de l'utilisateur connecté (nom, téléphone, avatar, adresse, ville). */
export async function apiUpdateProfile(updates: Partial<User>): Promise<User> {
  const res = await http.patch<Wrapped<Record<string, unknown>>>('/auth/me', {
    name: updates.name,
    // Un compte sans e-mail (créé par code) peut en ajouter un ; envoyé seulement s'il est renseigné.
    email: updates.email ? updates.email.trim().toLowerCase() : undefined,
    phone: updates.phone,
    avatar: updates.avatar,
    address: updates.address,
    city: updates.city,
    gps_lat: updates.gps_lat,
    gps_lng: updates.gps_lng,
  });
  return toUser(res.data);
}

// ─── Carnet d'adresses (chaque appel renvoie le compte à jour) ───

function addressBody(input: SavedAddressInput) {
  return {
    label: input.label.trim(),
    address: input.address.trim(),
    city: input.city.trim(),
    gps_lat: input.gps_lat ?? null,
    gps_lng: input.gps_lng ?? null,
    is_default: input.isDefault || undefined,
    // Absent : le quartier enregistré ne change pas.
    delivery_district_id: input.deliveryDistrictId,
  };
}

export async function apiSaveAddress(input: SavedAddressInput, id?: string): Promise<User> {
  const res = id
    ? await http.patch<Wrapped<Record<string, unknown>>>(`/auth/me/addresses/${encodeURIComponent(id)}`, addressBody(input))
    : await http.post<Wrapped<Record<string, unknown>>>('/auth/me/addresses', addressBody(input));
  return toUser(res.data);
}

export async function apiDeleteAddress(id: string): Promise<User> {
  const res = await http.delete<Wrapped<Record<string, unknown>>>(`/auth/me/addresses/${encodeURIComponent(id)}`);
  return toUser(res.data);
}

export async function apiSetDefaultAddress(id: string): Promise<User> {
  const res = await http.post<Wrapped<Record<string, unknown>>>(`/auth/me/addresses/${encodeURIComponent(id)}/default`);
  return toUser(res.data);
}

/** `currentPassword` vide pour un compte créé par code qui définit son premier mot de passe. */
export async function apiUpdateOwnPassword(currentPassword: string, newPassword: string): Promise<void> {
  await http.put('/auth/password', {
    current_password: currentPassword || undefined,
    password: newPassword,
    password_confirmation: newPassword,
  });
}

/**
 * Suppression de son propre compte (exigence Google Play). Les commandes passées sont
 * conservées mais détachées du compte.
 */
export async function apiDeleteOwnAccount(): Promise<void> {
  await http.delete('/auth/me');
  await clearToken();
}

/**
 * Envoie l'email de réinitialisation. L'API répond toujours 200, que l'email existe ou non
 * (on ne révèle pas quels emails ont un compte). `platform` choisit le lien du mail :
 * page du site ou écran de l'application.
 */
export async function apiRequestPasswordReset(email: string): Promise<void> {
  await http.post('/auth/forgot-password', {
    email: email.trim().toLowerCase(),
    platform: getConfig().authMode === 'token' ? 'mobile' : 'web',
  });
}

/** Nouveau mot de passe à partir du lien reçu par email (token + email). */
export async function apiResetPassword(token: string, email: string, password: string): Promise<void> {
  await http.post('/auth/reset-password', {
    token,
    email: email.trim().toLowerCase(),
    password,
    password_confirmation: password,
  });
}

// ─── Administration des comptes (rôle admin, vérifié par l'API) ───

export async function apiGetAllUsers(): Promise<User[]> {
  const res = await http.get<{ data: Record<string, unknown>[] }>('/admin/users', { query: { per_page: 500 } });
  return res.data.map(toUser);
}

/** Admin : nom, téléphone, rôle, blocage, adresse. */
export async function apiUpdateUser(id: string, updates: Partial<User>): Promise<User | null> {
  const res = await http.patch<Wrapped<Record<string, unknown>>>(`/admin/users/${id}`, {
    name: updates.name,
    phone: updates.phone,
    role: updates.role,
    blocked: updates.blocked,
    avatar: updates.avatar,
    address: updates.address,
    city: updates.city,
  });
  return toUser(res.data);
}

export async function apiDeleteUser(id: string): Promise<void> {
  await http.delete(`/admin/users/${id}`);
}

