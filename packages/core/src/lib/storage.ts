// Stockage clé/valeur asynchrone injecté par l'application hôte :
// AsyncStorage (ou SecureStore) sur mobile, localStorage (via un petit adaptateur) sur le web.
// Sert au jeton de connexion (mode 'token') et à la sauvegarde du panier.
export interface AsyncStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}
