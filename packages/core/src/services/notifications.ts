import type { Notification } from '../types/notifications';
import { http, type Wrapped } from '../lib/http';
import { toNotification } from './mappers';

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Enregistre le jeton push de l'appareil. Si l'utilisateur est connecté, l'API
 * rattache le jeton à son compte ; sinon il reste lié à l'appareil (invité).
 */
export async function apiRegisterDeviceToken(token: string, deviceId: string, platform: string): Promise<boolean> {
  try {
    await http.post('/devices', { token, device_id: deviceId, platform });
    return true;
  } catch {
    return false;
  }
}

export async function apiGetNotifications(): Promise<Notification[]> {
  const res = await http.get<{ data: any[] }>('/notifications', { query: { per_page: 50 } });
  return res.data.map(toNotification);
}

export async function apiMarkNotificationRead(id: string): Promise<void> {
  await http.patch(`/notifications/${id}/read`);
}

export async function apiMarkAllNotificationsRead(): Promise<void> {
  await http.post('/notifications/read-all');
}

export async function apiDeleteNotification(id: string): Promise<void> {
  await http.delete(`/notifications/${id}`);
}

export interface NotificationPreferences {
  orderUpdates: boolean;
  promotions: boolean;
  adminOps: boolean;
}

export async function apiGetNotificationPreferences(): Promise<NotificationPreferences> {
  const res = await http.get<Wrapped<any>>('/notifications/preferences');
  return {
    orderUpdates: res.data.order_updates ?? true,
    promotions: res.data.promotions ?? true,
    adminOps: res.data.admin_ops ?? true,
  };
}

export async function apiUpdateNotificationPreferences(prefs: Partial<NotificationPreferences>): Promise<void> {
  await http.put('/notifications/preferences', {
    order_updates: prefs.orderUpdates,
    promotions: prefs.promotions,
    admin_ops: prefs.adminOps,
  });
}
