export type UserRole = 'admin' | 'client' | 'livreur';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: string;
  avatar: string;
  blocked: boolean;
  address?: string;
  city?: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
}

export interface AuthContextType {
  user: User | null;
  users: User[];
  login: (email: string, password: string) => Promise<User | null>;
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
  /** Changement de mot de passe d'un utilisateur connecté (mot de passe actuel exigé). */
  updateOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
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
