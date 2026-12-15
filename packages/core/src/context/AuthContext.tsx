import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { User, RegisterInput, AuthContextType, PasswordRecovery, LivreurDetails, LivreurUpdateInput, SavedAddressInput } from '../types/auth';
import { onUnauthorized } from '../lib/http';
import {
  apiLogin, apiRegister, apiLogout, apiGetCurrentUser,
  apiUpdateProfile, apiUpdateOwnPassword, apiResetPassword,
  apiLoginWithPhoneCode, apiVerifyOwnPhone, apiSaveAddress, apiDeleteAddress, apiSetDefaultAddress,
} from '../services/auth';
import { getAdminApi, requireAdminApi } from '../lib/adminRegistry';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [showAuth, setShowAuth] = useState(false);
  // Les écrans s'affichent tout de suite (catalogue visible) pendant qu'on vérifie la session :
  // plus d'écran blanc sur réseau lent. `authLoading` permet d'afficher un indicateur si besoin.
  const [authLoading, setAuthLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState<PasswordRecovery | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiGetCurrentUser()
      .then((u) => { if (!cancelled) setUser(u); })
      .catch(() => { /* hors ligne : on reste en invité, nouvel essai au prochain lancement */ })
      .finally(() => { if (!cancelled) setAuthLoading(false); });

    // Session expirée pendant l'utilisation (réponse 401 de l'API) → retour en invité.
    const unsubscribe = onUnauthorized(() => setUser(null));
    return () => { cancelled = true; unsubscribe(); };
  }, []);

  const refreshUsers = useCallback(async () => {
    const admin = getAdminApi();
    if (!admin) return; // boutique et mobile : pas d'administration
    try {
      setUsers(await admin.getUsers());
    } catch {
      // l'écran admin affichera la liste vide ; pas de plantage
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') void refreshUsers();
    else setUsers([]);
  }, [user?.role, refreshUsers]);

  const login = useCallback(async (identifier: string, password: string) => {
    const u = await apiLogin(identifier, password);
    if (u) { setUser(u); setShowAuth(false); }
    return u;
  }, []);

  const loginWithPhoneCode = useCallback(async (phone: string, code: string, name?: string) => {
    const u = await apiLoginWithPhoneCode(phone, code, name);
    setUser(u);
    setShowAuth(false);
    return u;
  }, []);

  const verifyOwnPhone = useCallback(async (phone: string, code: string) => {
    const u = await apiVerifyOwnPhone(phone, code);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const { user: u, needsConfirmation } = await apiRegister(input);
    if (u && !needsConfirmation) { setUser(u); setShowAuth(false); }
    return { user: u, needsConfirmation };
  }, []);

  // Admin : création d'un compte. Un livreur est créé avec son dossier d'identité en une requête.
  const createUser = useCallback(async (input: RegisterInput, livreur?: LivreurDetails): Promise<User | null> => {
    // Un livreur n'existe qu'avec son dossier (formulaire « Nouveau livreur » du tableau de bord).
    if (input.role === 'livreur' && !livreur) {
      throw new Error("Un livreur se crée depuis l'onglet Livreurs, avec sa pièce d'identité et son garant.");
    }
    const created = input.role === 'livreur' && livreur
      ? await requireAdminApi().createCourier(input, livreur)
      : await requireAdminApi().createUser(input);
    void refreshUsers();
    return created;
  }, [refreshUsers]);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const updateUser = useCallback(async (id: string, updates: Partial<User>) => {
    // Son propre profil → /auth/me ; le compte de quelqu'un d'autre → route admin.
    const updated = id === user?.id ? await apiUpdateProfile(updates) : await requireAdminApi().updateUser(id, updates);
    if (updated && user?.id === id) setUser(updated);
    if (user?.role === 'admin') void refreshUsers();
    return updated;
  }, [user?.id, user?.role, refreshUsers]);

  // Les erreurs remontent à l'écran (toast) : une suppression ratée n'est plus affichée comme réussie.
  const deleteUser = useCallback(async (id: string): Promise<string | undefined> => {
    await requireAdminApi().deleteUser(id);
    void refreshUsers();
    return undefined;
  }, [refreshUsers]);

  const updateLivreur = useCallback(async (livreurId: string, input: LivreurUpdateInput) => {
    await requireAdminApi().updateCourier(livreurId, input);
    void refreshUsers();
  }, [refreshUsers]);

  const updateOwnPassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiUpdateOwnPassword(currentPassword, newPassword);
    setUser((u) => (u ? { ...u, hasPassword: true } : u));
  }, []);

  const refreshUser = useCallback(async () => {
    const u = await apiGetCurrentUser();
    setUser(u);
  }, []);

  const saveAddress = useCallback(async (input: SavedAddressInput, id?: string) => {
    const u = await apiSaveAddress(input, id);
    setUser(u);
    return u;
  }, []);

  const deleteAddress = useCallback(async (id: string) => {
    const u = await apiDeleteAddress(id);
    setUser(u);
    return u;
  }, []);

  const setDefaultAddress = useCallback(async (id: string) => {
    const u = await apiSetDefaultAddress(id);
    setUser(u);
    return u;
  }, []);

  const startPasswordRecovery = useCallback((token: string, email: string) => {
    setPasswordRecovery({ token, email });
  }, []);
  const clearPasswordRecovery = useCallback(() => setPasswordRecovery(null), []);

  const resetPassword = useCallback(async (newPassword: string) => {
    if (!passwordRecovery) throw new Error('Lien de réinitialisation manquant ou expiré.');
    await apiResetPassword(passwordRecovery.token, passwordRecovery.email, newPassword);
    setPasswordRecovery(null);
  }, [passwordRecovery]);

  return (
    <AuthContext.Provider value={{
      user, users, login, loginWithPhoneCode, verifyOwnPhone, register, createUser, logout, updateUser,
      deleteUser, updateLivreur, deleteLivreur: deleteUser,
      isLoggedIn: !!user,
      isAdmin: user?.role === 'admin',
      isLivreur: user?.role === 'livreur',
      isClient: user?.role === 'client',
      authLoading,
      showAuth, setShowAuth,
      passwordRecovery, startPasswordRecovery, clearPasswordRecovery, resetPassword,
      updateOwnPassword, refreshUser, saveAddress, deleteAddress, setDefaultAddress,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
