import type { ContactMessage } from '../types/app';
import { http, type Wrapped } from '../lib/http';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ContactInput {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  /** Jeton du captcha (Cloudflare Turnstile), quand il sera activé côté API. */
  captchaToken?: string;
}

/** Formulaire de contact public (limité en fréquence par l'API). */
export async function apiSendContactMessage(input: ContactInput): Promise<void> {
  await http.post('/contact', {
    name: input.name,
    email: input.email,
    phone: input.phone,
    subject: input.subject,
    message: input.message,
    captcha_token: input.captchaToken,
  });
}

function toMessage(r: any): ContactMessage {
  return {
    id: String(r.id),
    name: r.name,
    email: r.email,
    phone: r.phone ?? undefined,
    subject: r.subject ?? undefined,
    message: r.message,
    created_at: r.created_at,
    is_read: !!r.is_read,
    responded_at: r.responded_at ?? undefined,
    response: r.response ?? undefined,
  };
}

// ─── Admin ───

export async function apiGetContactMessages(): Promise<ContactMessage[]> {
  const res = await http.get<{ data: any[] }>('/admin/messages', { query: { per_page: 200 } });
  return res.data.map(toMessage);
}

export async function apiSetContactMessageRead(id: string, read: boolean): Promise<void> {
  await http.patch(`/admin/messages/${id}`, { is_read: read });
}

export async function apiReplyContactMessage(id: string, response: string): Promise<ContactMessage> {
  const res = await http.post<Wrapped<any>>(`/admin/messages/${id}/reply`, { response });
  return toMessage(res.data);
}

export async function apiDeleteContactMessage(id: string): Promise<void> {
  await http.delete(`/admin/messages/${id}`);
}
