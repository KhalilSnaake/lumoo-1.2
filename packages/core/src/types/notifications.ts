export type NotificationType = 'new_order' | 'assignment' | 'status_change' | 'general' | 'new_message';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  orderId?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<boolean>;
  /** Son Lumoo à chaque nouvelle notification (réglage gardé sur cet appareil). */
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  /** Nouvelle notification arrivée pendant la visite (à afficher en bandeau), sinon null. */
  incoming: Notification | null;
  dismissIncoming: () => void;
}
