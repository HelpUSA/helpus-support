import { NextRequest, NextResponse } from 'next/server';
import { ticketStore } from '@/lib/store';
import { requireRetomadaSuperAdmin, RETOMADA_NO_STORE } from '@/lib/retomada/auth';
import { readContacts, upsertContact } from '@/lib/retomada/contactsStore';
import { getBridgeStatus } from '@/lib/retomada/bridgeClient';
import { RETOMADA_TEMPLATES } from '@/lib/retomada/templates';
import { persistenceMode } from '@/lib/retomada/ticketing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET: lista de clientes/sites (tenants) + contato WhatsApp + status do Bridge + templates
export async function GET(req: NextRequest) {
  const guard = requireRetomadaSuperAdmin(req);
  if (!guard.ok) return guard.response;

  const contacts = readContacts();
  const tenants = ticketStore.getTenants().map((t) => ({
    id: t.id,
    name: t.name,
    domain: t.domain,
    primaryColor: t.primaryColor,
    contact: contacts[t.id] || null,
  }));
  const bridge = await getBridgeStatus();

  return NextResponse.json({
    success: true,
    bridge,
    persistence: persistenceMode(),
    runtime: process.env.VERCEL ? 'vercel' : 'local',
    templates: RETOMADA_TEMPLATES,
    tenants,
  }, { headers: RETOMADA_NO_STORE });
}

// PUT: define/atualiza o WhatsApp do cliente de um tenant
export async function PUT(req: NextRequest) {
  const guard = requireRetomadaSuperAdmin(req);
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  const tenantId = String(body.tenantId || '');
  if (!tenantId || !ticketStore.getTenantById(tenantId)) {
    return NextResponse.json({ success: false, error: 'tenant_not_found' }, { status: 404, headers: RETOMADA_NO_STORE });
  }
  try {
    const contact = upsertContact(tenantId, {
      contactName: body.contactName,
      whatsappPhone: body.whatsappPhone,
      whatsappJid: body.whatsappJid,
      linkedJids: body.linkedJids,
      autoTicket: body.autoTicket,
    });
    return NextResponse.json({ success: true, contact }, { headers: RETOMADA_NO_STORE });
  } catch (err: any) {
    const msg = err?.message || 'contact_save_failed';
    const status = msg.startsWith('invalid_') ? 400 : 500;
    return NextResponse.json({ success: false, error: msg }, { status, headers: RETOMADA_NO_STORE });
  }
}
