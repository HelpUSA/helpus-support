// Cliente server-side do WhatsApp Bridge local (D:\AntiG\whatsapp-bridge, HTTP em 127.0.0.1:8788).
// IMPORTANTE: o Bridge escuta apenas em loopback. Na Vercel (produção) ele é inalcançável por design;
// as rotas retornam `bridge_unreachable` de forma explícita em vez de simular envio.

export function getBridgeBaseUrl(): string {
  return (process.env.WHATSAPP_BRIDGE_URL || 'http://127.0.0.1:8788').replace(/\/+$/, '');
}

export interface BridgeResult<T = any> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

async function bridgeCall<T = any>(path: string, init?: RequestInit, timeoutMs = 8000): Promise<BridgeResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getBridgeBaseUrl()}${path}`, {
      ...init,
      cache: 'no-store',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
    const text = await res.text();
    let data: any = undefined;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = { raw: text };
    }
    if (!res.ok || (data && data.ok === false)) {
      return { ok: false, status: res.status, data, error: data?.error || `bridge_http_${res.status}` };
    }
    return { ok: true, status: res.status, data };
  } catch (err: any) {
    const aborted = err?.name === 'AbortError';
    return { ok: false, status: 0, error: aborted ? 'bridge_timeout' : `bridge_unreachable: ${err?.message || err}` };
  } finally {
    clearTimeout(timer);
  }
}

export interface BridgeStatus {
  reachable: boolean;
  connected: boolean;
  me?: { id?: string; name?: string; lid?: string } | null;
  menuEnabled?: boolean;
  baseUrl: string;
  error?: string;
}

export async function getBridgeStatus(): Promise<BridgeStatus> {
  const r = await bridgeCall<{ connected: boolean; me: any; menuEnabled: boolean }>('/status', { method: 'GET' }, 4000);
  return {
    reachable: r.status !== 0,
    connected: Boolean(r.ok && r.data?.connected),
    me: r.data?.me || null,
    menuEnabled: r.data?.menuEnabled,
    baseUrl: getBridgeBaseUrl(),
    error: r.ok ? undefined : r.error,
  };
}

export interface BridgeContact {
  remote_jid: string;
  phone: string;
  display_name: string;
}

export async function searchBridgeContacts(q: string, limit = 25): Promise<BridgeResult<BridgeContact[]>> {
  const r = await bridgeCall<{ contacts: BridgeContact[] }>(`/contacts?q=${encodeURIComponent(q.trim())}`, { method: 'GET' });
  if (!r.ok) return { ok: false, status: r.status, error: r.error };
  return { ok: true, status: r.status, data: (r.data?.contacts || []).slice(0, limit) };
}

export async function sendBridgeMessage(jid: string, text: string): Promise<BridgeResult> {
  if (!jid || !text.trim()) return { ok: false, status: 400, error: 'missing_jid_or_text' };
  return bridgeCall('/send', { method: 'POST', body: JSON.stringify({ jid, text }) }, 20000);
}
