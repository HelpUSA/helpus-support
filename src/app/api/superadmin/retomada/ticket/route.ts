import { NextRequest, NextResponse } from 'next/server';
import { ticketStore } from '@/lib/store';
import { requireRetomadaSuperAdmin, RETOMADA_NO_STORE } from '@/lib/retomada/auth';
import { getContact } from '@/lib/retomada/contactsStore';
import { loadConversation } from '@/lib/retomada/conversation';
import { analyzeConversation } from '@/lib/retomada/intent';
import { createRetomadaTicket } from '@/lib/retomada/ticketing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CATEGORIES = ['bug', 'feature', 'question', 'support'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

// POST { tenantId, title?, description?, category?, priority? } : abre chamado vinculado ao tenant (botão manual)
export async function POST(req: NextRequest) {
  const guard = requireRetomadaSuperAdmin(req);
  if (!guard.ok) return guard.response;

  const body = await req.json().catch(() => ({}));
  const tenant = ticketStore.getTenantById(String(body.tenantId || ''));
  if (!tenant) {
    return NextResponse.json({ success: false, error: 'tenant_not_found' }, { status: 404, headers: RETOMADA_NO_STORE });
  }
  const contact = getContact(tenant.id);
  const analysis = analyzeConversation(loadConversation(tenant.id, contact).messages);

  try {
    const r = await createRetomadaTicket({
      tenantId: tenant.id,
      title: body.title ? String(body.title) : undefined,
      description: body.description ? String(body.description).slice(0, 4000) : undefined,
      category: CATEGORIES.includes(body.category) ? body.category : undefined,
      priority: PRIORITIES.includes(body.priority) ? body.priority : undefined,
      jid: contact?.whatsappJid,
      contactName: contact?.contactName,
      analysis,
      trigger: 'manual_button',
      operatorEmail: guard.auth.userEmail,
    });
    return NextResponse.json({
      success: true,
      persistence: r.persistence,
      ticket: { id: r.ticket.id, code: r.ticket.code, status: r.ticket.status, title: r.ticket.title },
    }, { status: 201, headers: RETOMADA_NO_STORE });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'ticket_create_failed' }, { status: 500, headers: RETOMADA_NO_STORE });
  }
}
