import { NextRequest, NextResponse } from 'next/server';
import { ticketStore } from '@/lib/store';
import { requireRetomadaSuperAdmin, RETOMADA_NO_STORE } from '@/lib/retomada/auth';
import { getContact } from '@/lib/retomada/contactsStore';
import { loadConversation } from '@/lib/retomada/conversation';
import { analyzeConversation } from '@/lib/retomada/intent';
import { createRetomadaTicket } from '@/lib/retomada/ticketing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET ?tenantId= : conversa + análise da resposta. Se o tenant tiver `autoTicket` ligado e a resposta
// for elegível (erro/ajuste) e ainda não tiver gerado chamado, abre o chamado automaticamente.
export async function GET(req: NextRequest) {
  const guard = requireRetomadaSuperAdmin(req);
  if (!guard.ok) return guard.response;

  const tenantId = req.nextUrl.searchParams.get('tenantId') || '';
  const tenant = ticketStore.getTenantById(tenantId);
  if (!tenant) {
    return NextResponse.json({ success: false, error: 'tenant_not_found' }, { status: 404, headers: RETOMADA_NO_STORE });
  }

  const contact = getContact(tenant.id);
  const conv = loadConversation(tenant.id, contact);
  const analysis = analyzeConversation(conv.messages);

  let autoTicket: { created: boolean; reason: string; ticketId?: string; code?: string; persistence?: string } = {
    created: false, reason: contact?.autoTicket ? 'not_eligible' : 'auto_ticket_disabled',
  };

  const alreadyTicketed = Boolean(contact?.lastTicketedInboundTs && analysis.latestInboundTs &&
    contact.lastTicketedInboundTs >= analysis.latestInboundTs);

  if (contact?.autoTicket && analysis.autoEligible && analysis.latestInboundTs && !alreadyTicketed) {
    try {
      const r = await createRetomadaTicket({
        tenantId: tenant.id,
        jid: contact.whatsappJid,
        contactName: contact.contactName,
        analysis,
        trigger: 'auto_rule',
        operatorEmail: guard.auth.userEmail,
      });
      autoTicket = { created: true, reason: 'auto_rule_matched', ticketId: r.ticket.id, code: r.ticket.code, persistence: r.persistence };
    } catch (err: any) {
      autoTicket = { created: false, reason: `auto_ticket_failed: ${err?.message || err}` };
    }
  } else if (alreadyTicketed) {
    autoTicket = { created: false, reason: 'already_ticketed', code: contact?.lastTicketCode, ticketId: contact?.lastTicketId };
  }

  return NextResponse.json({
    success: true,
    tenant: { id: tenant.id, name: tenant.name, domain: tenant.domain },
    contact: contact || null,
    messages: conv.messages,
    bridgeLogAvailable: conv.bridgeLogAvailable,
    bridgeLogError: conv.bridgeLogError,
    analysis,
    autoTicket,
  }, { headers: RETOMADA_NO_STORE });
}
