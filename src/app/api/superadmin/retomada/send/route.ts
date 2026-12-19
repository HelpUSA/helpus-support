import { NextRequest, NextResponse } from 'next/server';
import { ticketStore } from '@/lib/store';
import { requireRetomadaSuperAdmin, RETOMADA_NO_STORE } from '@/lib/retomada/auth';
import { appendOutreach, getContact } from '@/lib/retomada/contactsStore';
import { sendBridgeMessage } from '@/lib/retomada/bridgeClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST { tenantId, text, templateId? } : dispara a mensagem pelo WhatsApp Bridge local (127.0.0.1:8788)
export async function POST(req: NextRequest) {
  const guard = requireRetomadaSuperAdmin(req);
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  const tenant = ticketStore.getTenantById(String(body.tenantId || ''));
  if (!tenant) {
    return NextResponse.json({ success: false, error: 'tenant_not_found' }, { status: 404, headers: RETOMADA_NO_STORE });
  }
  const text = String(body.text || '').trim();
  if (!text || text.length > 4000) {
    return NextResponse.json({ success: false, error: 'invalid_text' }, { status: 400, headers: RETOMADA_NO_STORE });
  }
  const contact = getContact(tenant.id);
  if (!contact?.whatsappJid) {
    return NextResponse.json({ success: false, error: 'tenant_without_whatsapp' }, { status: 409, headers: RETOMADA_NO_STORE });
  }

  const result = await sendBridgeMessage(contact.whatsappJid, text);
  const entry = {
    ts: new Date().toISOString(),
    tenantId: tenant.id,
    jid: contact.whatsappJid,
    text,
    templateId: body.templateId ? String(body.templateId).slice(0, 40) : undefined,
    status: result.ok ? 'sent' as const : 'failed' as const,
    error: result.ok ? undefined : result.error,
    operator: guard.auth.userEmail,
  };
  try {
    appendOutreach(entry);
  } catch (err) {
    console.error('[RETOMADA] Falha ao gravar log de disparo:', err);
  }

  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error, status: 'failed' },
      { status: result.status === 0 ? 503 : 502, headers: RETOMADA_NO_STORE });
  }
  return NextResponse.json({ success: true, status: 'sent', sentAt: entry.ts }, { headers: RETOMADA_NO_STORE });
}
