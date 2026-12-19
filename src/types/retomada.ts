// Módulo Retomada / Pós-Venda Proativa via WhatsApp (HelpUS Support)

export interface RetomadaContact {
  tenantId: string;
  /** Nome da pessoa de contato (ex.: "Dr. Eduardo") usado no {nome} dos templates */
  contactName?: string;
  /** Telefone em formato livre informado pelo operador (normalizado para dígitos com DDI 55) */
  whatsappPhone?: string;
  /** JID preferencial para envio pelo Bridge (ex.: 5583999999999@s.whatsapp.net ou 6159...@lid) */
  whatsappJid?: string;
  /** JIDs adicionais (ex.: @lid e @s.whatsapp.net do mesmo contato) usados para montar a conversa */
  linkedJids?: string[];
  /** Quando true, respostas classificadas como ajuste/erro abrem chamado automaticamente */
  autoTicket?: boolean;
  /** Timestamp (ISO) da última mensagem recebida que já gerou chamado — evita duplicidade */
  lastTicketedInboundTs?: string;
  lastTicketId?: string;
  lastTicketCode?: string;
  updatedAt?: string;
}

export interface RetomadaMessage {
  id: string;
  ts: string;
  fromMe: boolean;
  remoteJid: string;
  pushName?: string;
  text: string;
  source: 'bridge_log' | 'outreach_log';
  templateId?: string;
}

export type RetomadaIntent = 'bug_report' | 'needs_adjustment' | 'question' | 'positive' | 'no_signal';

export interface RetomadaAnalysis {
  intent: RetomadaIntent;
  confidence: number; // 0..1 (heurística por palavras-chave)
  suggestTicket: boolean;
  autoEligible: boolean;
  category: 'bug' | 'feature' | 'question' | 'support';
  priority: 'low' | 'medium' | 'high';
  matchedKeywords: string[];
  analyzedInbound: number;
  latestInboundTs?: string;
  suggestedTitle?: string;
  excerpt?: string;
  engine: 'keyword_heuristic_v1';
}

export interface RetomadaTemplate {
  id: string;
  label: string;
  description: string;
  text: string;
}
