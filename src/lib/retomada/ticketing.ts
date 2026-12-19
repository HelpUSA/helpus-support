// Abertura de chamado a partir da conversa de Retomada. O chamado nasce no fluxo normal do Support Hub
// (status inicial definido pelo TicketStore, aguardando aprovação Master) — a Retomada NUNCA aprova sozinha.
import { ticketStore } from '@/lib/store';
import { RetomadaAnalysis } from '@/types/retomada';
import { markTicketed } from './contactsStore';

export interface RetomadaTicketInput {
  tenantId: string;
  title?: string;
  description?: string;
  category?: 'bug' | 'feature' | 'question' | 'support';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  jid?: string;
  contactName?: string;
  analysis?: Partial<RetomadaAnalysis>;
  trigger: 'manual_button' | 'auto_rule';
  operatorEmail?: string;
}

export function persistenceMode(): 'shared_github' | 'local_file' {
  return (process.env.SERVICE_WORKER_GITHUB_TOKEN || process.env.GITHUB_TOKEN || process.env.GH_TOKEN) ? 'shared_github' : 'local_file';
}

export async function createRetomadaTicket(input: RetomadaTicketInput) {
  const tenant = ticketStore.getTenantById(input.tenantId);
  if (!tenant) throw new Error('tenant_not_found');

  const domain = tenant.domain?.startsWith('http') ? tenant.domain : `https://${tenant.domain}`;
  const excerpt = input.analysis?.excerpt || '';
  const title = (input.title || input.analysis?.suggestedTitle || `[Retomada WhatsApp] Solicitação de ${tenant.name}`).slice(0, 140);
  const description = [
    input.description?.trim() || 'Chamado aberto a partir da conversa de Retomada / Pós-Venda via WhatsApp.',
    '',
    `Cliente: ${input.contactName || tenant.name}`,
    `Site: ${domain}`,
    input.jid ? `WhatsApp: ${input.jid}` : '',
    input.analysis?.intent ? `Classificação: ${input.analysis.intent} (confiança ${Math.round((input.analysis.confidence || 0) * 100)}%, motor ${input.analysis.engine || 'manual'})` : '',
    `Origem: ${input.trigger === 'auto_rule' ? 'abertura automática por regra' : 'botão manual do operador'}`,
    excerpt ? `\nTrecho da conversa:\n${excerpt}` : '',
  ].filter(Boolean).join('\n');

  const ticket = await ticketStore.createTicketAsync({
    tenantId: tenant.id,
    title,
    description,
    category: input.category || (input.analysis?.category as any) || 'support',
    priority: input.priority || (input.analysis?.priority as any) || 'medium',
    createdByEmail: input.operatorEmail || 'helpus.ecommerce@gmail.com',
    createdByName: 'Retomada WhatsApp (HelpUS)',
    contextData: {
      url: domain,
      applicationUrl: domain,
      extraMeta: {
        source: 'retomada_whatsapp',
        trigger: input.trigger,
        jid: input.jid,
        intent: input.analysis?.intent,
        matchedKeywords: input.analysis?.matchedKeywords,
        latestInboundTs: input.analysis?.latestInboundTs,
      },
    },
  });

  if (!ticket) throw new Error('ticket_persistence_failed');
  try {
    markTicketed(tenant.id, input.analysis?.latestInboundTs, ticket.id, ticket.code);
  } catch (err) {
    console.error('[RETOMADA] Falha ao registrar dedupe local do chamado:', err);
  }
  return { ticket, persistence: persistenceMode() };
}
