export type UserRole = 'admin' | 'client' | 'livreur';

export interface User {
  id: string;
  name: string;
  /** Vide pour un compte créé par code WhatsApp (il peut en ajouter un depuis son profil). */
  email: string;
  /** E-mail ajouté depuis le profil, en attente du clic sur le lien de confirmation (sinon vide). */
  pendingEmail?: string;
  phone: string;
  /** Numéro prouvé par un code WhatsApp : connexion par code ou par numéro + mot de passe possible. */
  phoneVerified: boolean;
  /** Faux pour un compte créé par code : il définit son mot de passe sans donner l'actuel. */
  hasPassword: boolean;
  role: UserRole;
  createdAt: string;
  avatar: string;
  blocked: boolean;
  address?: string;
  city?: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  /** Carnet d'adresses de livraison (compte connecté seulement), adresse par défaut en premier. */
  addresses?: SavedAddress[];
}

/** Adresse de livraison enregistrée (Maison, Bureau…). Une seule est « par défaut ». */
export interface SavedAddress {
  id: string;
  label: string;
  address: string;
  city: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  isDefault: boolean;
  /** Quartier de livraison (zones et frais), null si non renseigné. */
  deliveryDistrictId?: number | null;
}

export interface SavedAddressInput {
  label: string;
  address: string;
  city: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  isDefault?: boolean;
  deliveryDistrictId?: number | null;
}

/** Nombre maximal d'adresses par compte (même limite que l'API). */
export const MAX_SAVED_ADDRESSES = 10;

export interface AuthContextType {
  user: User | null;
  users: User[];
  /** `identifier` : e-mail ou numéro de téléphone vérifié. Renvoie null si les identifiants sont faux. */
  login: (identifier: string, password: string) => Promise<User | null>;
  /** Connexion (ou création du compte) par le code reçu sur WhatsApp. Lève ApiError si le code est faux. */
  loginWithPhoneCode: (phone: string, code: string, name?: string) => Promise<User>;
  /** Vérifie le numéro du compte connecté avec le code reçu sur WhatsApp. */
  verifyOwnPhone: (phone: string, code: string) => Promise<User>;
  register: (data: RegisterInput) => Promise<{ user: User | null; needsConfirmation: boolean }>;
  /** Admin : création d'un compte. Pour un livreur, `livreur` porte le dossier d'identité. */
  createUser: (data: RegisterInput, livreur?: LivreurDetails) => Promise<User | null>;
  logout: () => void;
  updateUser: (id: string, updates: Partial<User>) => Promise<User | null>;
  /** Lève une erreur en cas d'échec ; renvoie un éventuel avertissement à afficher. */
  deleteUser: (id: string) => Promise<string | undefined>;
  /** Admin : coordonnées, mot de passe et dossier d'identité du livreur. Lève une erreur en cas d'échec. */
  updateLivreur: (livreurId: string, input: LivreurUpdateInput) => Promise<void>;
  deleteLivreur: (livreurId: string) => Promise<string | undefined>;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isLivreur: boolean;
  isClient: boolean;
  /** true tant que la session n'a pas été vérifiée auprès de l'API. */
  authLoading: boolean;
  showAuth: boolean;
  setShowAuth: (show: boolean) => void;
  /** Lien de réinitialisation ouvert (token + email reçus par email), sinon null. */
  passwordRecovery: PasswordRecovery | null;
  startPasswordRecovery: (token: string, email: string) => void;
  clearPasswordRecovery: () => void;
  /** Nouveau mot de passe à partir du lien de réinitialisation. */
  resetPassword: (newPassword: string) => Promise<void>;
  /** Changement de mot de passe d'un utilisateur connecté (mot de passe actuel exigé, sauf compte créé par code). */
  updateOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** Recharge le compte connecté (après une commande qui a enregistré son adresse, par exemple). */
  refreshUser: () => Promise<void>;
  /** Carnet d'adresses : ajout (sans id) ou modification. Lève ApiError (422 : erreurs par champ). */
  saveAddress: (input: SavedAddressInput, id?: string) => Promise<User>;
  deleteAddress: (id: string) => Promise<User>;
  setDefaultAddress: (id: string) => Promise<User>;
}

/** Dossier d'identité d'un livreur (pièces stockées dans un espace privé de l'API). */
export interface LivreurDetails {
  profilePhoto?: File | null;
  identityDocument?: File | null;
  guarantorName: string;
  guarantorAddress: string;
  guarantorPhone: string;
  guarantorIdentityDocument?: File | null;
  guarantorConsent: boolean;
}

export interface LivreurUpdateInput extends LivreurDetails {
  name: string;
  email: string;
  phone: string;
  address: string;
  /** Nouveau mot de passe, ou undefined pour le garder. */
  password?: string;
}

export interface PasswordRecovery {
  token: string;
  email: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  /** Ignoré par l'API : un compte créé par inscription est toujours « client ». */
  role?: UserRole;
  address?: string;
}
