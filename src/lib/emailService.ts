import nodemailer from 'nodemailer';
import { Ticket } from '@/types/ticket';

export const EMAIL_CONFIG = {
  masterTarget: 'helpus.ecommerce@gmail.com',
  fromAddress: '"HelpUS Support Hub" <helpus.ecommerce@gmail.com>',
};

export interface EmailLog {
  id: string;
  ticketId: string;
  recipient: string;
  subject: string;
  htmlBody: string;
  status: 'sent' | 'queued' | 'simulated' | 'failed';
  error?: string;
  timestamp: string;
}

class EmailNotificationService {
  private logs: EmailLog[] = [];

  private getTransporter() {
    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER || process.env.EMAIL_USER || 'helpus.ecommerce@gmail.com';
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS || '';

    if (!user || !pass) {
      return null;
    }

    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  getLogs(): EmailLog[] {
    return [...this.logs];
  }

  async sendNewTicketEmail(ticket: Ticket): Promise<EmailLog> {
    const isEduardoTicket = ticket.tenantId === 'neuro.eduardomagalhaes' || ticket.createdByEmail?.toLowerCase() === 'eduardojcmagalhaes@gmail.com';
    const recipientList = [EMAIL_CONFIG.masterTarget, ticket.createdByEmail];
    if (isEduardoTicket) {
      recipientList.push('eduardojcmagalhaes@gmail.com');
    }
    const recipients = Array.from(new Set(recipientList.filter(Boolean))).join(', ');
    const subject = `[HelpUS Support] 🔔 Nova Solicitação ${ticket.code} — ${ticket.tenantName}: ${ticket.title}`;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px; border-radius: 16px;">
        <div style="border-bottom: 2px solid #6366f1; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #818cf8; margin: 0;">HelpUS Support Hub</h2>
          <p style="color: #94a3b8; font-size: 14px; margin: 4px 0 0 0;">Alerta de Nova Solicitação de Atendimento (Aguardando Aprovação Master)</p>
        </div>

        <div style="background-color: #1e293b; padding: 16px; border-radius: 12px; margin-bottom: 20px;">
          <p style="margin: 6px 0;"><strong>🎫 Código:</strong> <span style="color: #818cf8; font-family: monospace; font-weight: bold;">${ticket.code}</span></p>
          <p style="margin: 6px 0;"><strong>🏢 Cliente (Empresa):</strong> ${ticket.tenantName}</p>
          <p style="margin: 6px 0;"><strong>👤 Solicitante:</strong> ${ticket.createdByName} (&lt;${ticket.createdByEmail}&gt;)</p>
          <p style="margin: 6px 0;"><strong>⚠️ Prioridade:</strong> ${(ticket.priority || 'medium').toUpperCase()}</p>
          <p style="margin: 6px 0;"><strong>📅 Data/Hora:</strong> ${new Date(ticket.createdAt).toLocaleString('pt-BR')}</p>
        </div>

        <div style="background-color: #020617; padding: 16px; border-radius: 12px; border: 1px solid #334155; margin-bottom: 24px;">
          <h4 style="color: #e2e8f0; margin-top: 0;">📌 Descrição da Solicitação:</h4>
          <p style="color: #cbd5e1; white-space: pre-wrap; line-height: 1.6;">${ticket.description}</p>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="https://support.helpusbr.com/portal" style="background-color: #6366f1; color: #ffffff; padding: 12px 24px; font-weight: bold; border-radius: 8px; text-decoration: none; display: inline-block;">
            👑 Acessar Área Master para Aprovar (Aceitar) ou Rejeitar
          </a>
        </div>
      </div>
    `;

    return this.dispatch(ticket.id, recipients, subject, htmlBody);
  }

  async sendTicketStatusUpdateEmail(ticket: Ticket, statusText: string): Promise<EmailLog> {
    const isEduardoTicket = ticket.tenantId === 'neuro.eduardomagalhaes' || ticket.createdByEmail?.toLowerCase() === 'eduardojcmagalhaes@gmail.com';
    const recipientList = [EMAIL_CONFIG.masterTarget, ticket.createdByEmail];
    if (isEduardoTicket) {
      recipientList.push('eduardojcmagalhaes@gmail.com');
    }
    const recipients = Array.from(new Set(recipientList.filter(Boolean))).join(', ');
    const subject = `[HelpUS Support] 🟢 Chamado ${ticket.code} Atualizado — Status: ${(ticket.status || 'pending_approval').toUpperCase()}`;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px; border-radius: 16px;">
        <div style="border-bottom: 2px solid #10b981; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #34d399; margin: 0;">HelpUS Support Hub</h2>
          <p style="color: #94a3b8; font-size: 14px; margin: 4px 0 0 0;">Atualização de Atendimento de Chamado</p>
        </div>

        <div style="background-color: #1e293b; padding: 16px; border-radius: 12px; margin-bottom: 20px;">
          <p style="margin: 6px 0;"><strong>🎫 Código:</strong> <span style="color: #34d399; font-family: monospace; font-weight: bold;">${ticket.code}</span></p>
          <p style="margin: 6px 0;"><strong>🏢 Cliente:</strong> ${ticket.tenantName}</p>
          <p style="margin: 6px 0;"><strong>📌 Solicitação:</strong> ${ticket.title}</p>
          <p style="margin: 6px 0;"><strong>📊 Novo Status:</strong> <span style="color: #f59e0b; font-weight: bold;">${(ticket.status || 'pending_approval').toUpperCase()}</span></p>
        </div>

        <div style="background-color: #020617; padding: 16px; border-radius: 12px; border: 1px solid #334155; margin-bottom: 24px;">
          <h4 style="color: #e2e8f0; margin-top: 0;">💬 Detalhes da Atualização:</h4>
          <p style="color: #cbd5e1; white-space: pre-wrap; line-height: 1.6;">${statusText}</p>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="https://support.helpusbr.com/portal" style="background-color: #10b981; color: #ffffff; padding: 12px 24px; font-weight: bold; border-radius: 8px; text-decoration: none; display: inline-block;">
            Ver Acompanhamento no Portal do Cliente
          </a>
        </div>
      </div>
    `;

    return this.dispatch(ticket.id, recipients, subject, htmlBody);
  }

  async sendTicketResolvedEmail(
    ticket: Ticket,
    solutionText: string,
    extraAttachments?: Array<{ filename: string; content: Buffer; contentType?: string }>
  ): Promise<EmailLog> {
    const isEduardoTicket = ticket.tenantId === 'neuro.eduardomagalhaes' || ticket.createdByEmail?.toLowerCase().includes('eduardojcmagalhaes@gmail.com');
    const recipientList = [EMAIL_CONFIG.masterTarget, ticket.createdByEmail];
    if (isEduardoTicket) {
      recipientList.push('eduardojcmagalhaes@gmail.com');
    }
    const recipients = Array.from(new Set(recipientList.filter(Boolean))).join(', ');
    const subject = `[HelpUS Support] 🎉 Chamado ${ticket.code} Concluído & Resolvido — ${ticket.tenantName}`;
    const rep = ticket.resolutionReport;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px; border-radius: 16px; max-width: 680px; margin: 0 auto;">
        <div style="border-bottom: 2px solid #10b981; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #34d399; margin: 0;">HelpUS Support Hub</h2>
          <p style="color: #94a3b8; font-size: 14px; margin: 4px 0 0 0;">Relatório de Conclusão &amp; Solução de Chamado Técnico</p>
        </div>

        <div style="background-color: #1e293b; padding: 16px; border-radius: 12px; margin-bottom: 20px;">
          <p style="margin: 6px 0;"><strong>🎫 Código do Chamado:</strong> <span style="color: #34d399; font-family: monospace; font-weight: bold; font-size: 15px;">${ticket.code}</span></p>
          <p style="margin: 6px 0;"><strong>🏢 Cliente / Sistema:</strong> ${ticket.tenantName}</p>
          <p style="margin: 6px 0;"><strong>👤 Solicitante:</strong> ${ticket.createdByName} (&lt;${ticket.createdByEmail}&gt;)</p>
          <p style="margin: 6px 0;"><strong>📌 Solicitação:</strong> ${ticket.title}</p>
          <p style="margin: 6px 0;"><strong>📊 Status Final:</strong> <span style="color: #10b981; font-weight: bold; background: #064e3b; padding: 2px 8px; border-radius: 6px;">CONCLUÍDO &amp; RESOLVIDO (100%)</span></p>
          <p style="margin: 6px 0;"><strong>📅 Data de Resolução:</strong> ${new Date(ticket.updatedAt || new Date()).toLocaleString('pt-BR')}</p>
        </div>

        <!-- Estado de Autorizações -->
        <div style="background-color: #131d2e; border: 1px solid #1e3a8a; padding: 16px; border-radius: 12px; margin-bottom: 20px;">
          <h4 style="color: #93c5fd; margin-top: 0; margin-bottom: 8px;">🛡️ Estado de Autorizações:</h4>
          <p style="margin: 4px 0; font-size: 13px; color: #e2e8f0;">• <strong>Solicitante:</strong> ${ticket.createdByName} (&lt;${ticket.createdByEmail}&gt;)</p>
          <p style="margin: 4px 0; font-size: 13px; color: #e2e8f0;">• <strong>Autorização Master SuperAdmin:</strong> <span style="color: #34d399; font-weight: bold;">Aprovado pelo Master</span> (HelpUS Master SuperAdmin)</p>
          <p style="margin: 4px 0; font-size: 13px; color: #e2e8f0;">• <strong>Verificação de Permissão:</strong> Validação em camada de servidor estrita contra bypass do painel de administração</p>
        </div>

        <div style="background-color: #020617; padding: 18px; border-radius: 12px; border: 1px solid #334155; margin-bottom: 24px;">
          <h4 style="color: #38bdf8; margin-top: 0;">✨ Detalhamento das Correções e Solução Técnica:</h4>
          <div style="color: #cbd5e1; white-space: pre-wrap; line-height: 1.6; font-size: 13px;">${solutionText}</div>
          ${rep ? `
          <div style="margin-top: 16px; padding-top: 14px; border-top: 1px solid #1e293b; font-size: 13px; color: #e2e8f0;">
            <p style="margin: 6px 0;">📍 <strong>Local Exato do Site Alterado:</strong> ${rep.locationChanged || 'Interface da aplicação'}</p>
            ${rep.visualBeforeDesc ? `<p style="margin: 6px 0; color: #fca5a5;">❌ <strong>Estado Anterior (Antes):</strong> ${rep.visualBeforeDesc}</p>` : ''}
            ${rep.visualAfterDesc ? `<p style="margin: 6px 0; color: #6ee7b7;">✅ <strong>Estado Atual em Produção (Depois):</strong> ${rep.visualAfterDesc}</p>` : ''}
            ${rep.commitSha ? `<p style="margin: 6px 0;">📦 <strong>Commit GitHub:</strong> <code>${rep.commitSha}</code> (${(rep.modifiedFiles || []).join(', ')})</p>` : ''}
            ${rep.howToTest ? `<p style="margin: 6px 0; color: #a5b4fc;">🔍 <strong>Onde e Como Testar:</strong> ${rep.howToTest}</p>` : ''}
          </div>
          ` : ''}
        </div>

        <div style="background-color: #1e1b4b; border: 1px solid #4338ca; padding: 16px; border-radius: 12px; margin-bottom: 24px; text-align: center;">
          <p style="color: #c7d2fe; font-size: 14px; margin-top: 0; margin-bottom: 12px;">
            Acesse a aplicação atualizada ou baixe o laudo técnico completo em PDF (com os prints Antes/Depois):
          </p>
          <div style="display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
            <a href="${rep?.targetUrl || ticket.contextData?.url || 'https://support.helpusbr.com'}" style="background-color: #4f46e5; color: #ffffff; padding: 10px 20px; font-weight: bold; border-radius: 8px; text-decoration: none; display: inline-block;">
              🌐 Acessar ${ticket.tenantName || 'Aplicação'}
            </a>
            <a href="https://support.helpusbr.com/portal" style="background-color: #10b981; color: #ffffff; padding: 10px 20px; font-weight: bold; border-radius: 8px; text-decoration: none; display: inline-block;">
              📄 Baixar Laudo PDF no Suporte
            </a>
          </div>
        </div>

        <div style="border-top: 1px solid #334155; padding-top: 12px; font-size: 11px; color: #64748b; text-align: center;">
          HelpUS SaaS Technology • Relatório gerado e homologado automaticamente • https://support.helpusbr.com
        </div>
      </div>
    `;

    return this.dispatch(ticket.id, recipients, subject, htmlBody, extraAttachments);
  }

  async sendTicketCancelledEmail(ticket: Ticket, cancellationReason: string, cancelledByName: string): Promise<EmailLog> {
    const recipients = [EMAIL_CONFIG.masterTarget, ticket.createdByEmail].filter(Boolean).join(', ');
    const subject = `[HelpUS Support] 🗑️ Chamado ${ticket.code} Cancelado/Excluído pelo Cliente — ${ticket.tenantName}`;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px; border-radius: 16px;">
        <div style="border-bottom: 2px solid #ef4444; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #f87171; margin: 0;">HelpUS Support Hub</h2>
          <p style="color: #94a3b8; font-size: 14px; margin: 4px 0 0 0;">Alerta de Cancelamento de Solicitação pelo Cliente</p>
        </div>

        <div style="background-color: #1e293b; padding: 16px; border-radius: 12px; margin-bottom: 20px;">
          <p style="margin: 6px 0;"><strong>🎫 Código:</strong> <span style="color: #f87171; font-family: monospace; font-weight: bold;">${ticket.code}</span></p>
          <p style="margin: 6px 0;"><strong>🏢 Cliente:</strong> ${ticket.tenantName}</p>
          <p style="margin: 6px 0;"><strong>👤 Cancelado Por:</strong> ${cancelledByName}</p>
          <p style="margin: 6px 0;"><strong>📌 Solicitação Original:</strong> ${ticket.title}</p>
        </div>

        <div style="background-color: #020617; padding: 16px; border-radius: 12px; border: 1px solid #7f1d1d; margin-bottom: 24px;">
          <h4 style="color: #fca5a5; margin-top: 0;">📝 Observação de Cancelamento do Cliente:</h4>
          <p style="color: #fecdd3; white-space: pre-wrap; line-height: 1.6;">${cancellationReason}</p>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="https://support.helpusbr.com/portal" style="background-color: #ef4444; color: #ffffff; padding: 12px 24px; font-weight: bold; border-radius: 8px; text-decoration: none; display: inline-block;">
            Acessar Área Master de Chamados
          </a>
        </div>
      </div>
    `;

    return this.dispatch(ticket.id, recipients, subject, htmlBody);
  }

  private cleanRecipientEmail(rawRecipient: string): string {
    if (!rawRecipient) return EMAIL_CONFIG.masterTarget;
    const list = rawRecipient.split(',').map((e) => e.trim()).filter(Boolean);
    const cleanedList = list.map((email) => {
      const lower = email.toLowerCase();
      if (lower.endsWith('@publicarte.com.br') || lower.includes('publicarte.com.br')) {
        return 'publicarte09@gmail.com';
      }
      if (lower.endsWith('@helpusbr.com') && lower.includes('eduardo')) {
        return 'eduardojcmagalhaes@gmail.com';
      }
      return email;
    });
    return Array.from(new Set(cleanedList)).join(', ');
  }

  private async dispatch(
    ticketId: string,
    recipient: string,
    subject: string,
    htmlBody: string,
    attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>
  ): Promise<EmailLog> {
    const finalRecipient = this.cleanRecipientEmail(recipient);

    const log: EmailLog = {
      id: `mail-${Date.now()}`,
      ticketId,
      recipient: finalRecipient,
      subject,
      htmlBody,
      status: 'simulated',
      timestamp: new Date().toISOString(),
    };

    const transporter = this.getTransporter();
    if (transporter) {
      try {
        await transporter.sendMail({
          from: EMAIL_CONFIG.fromAddress,
          to: finalRecipient,
          subject,
          html: htmlBody,
          ...(attachments && attachments.length > 0 ? { attachments } : {}),
        });
        log.status = 'sent';
      } catch (err: any) {
        const errMsg = err?.message || String(err);
        console.error('Error sending email via SMTP:', err);
        log.status = 'failed';
        log.error = errMsg;
      }
    } else {
      log.error = 'SMTP não configurado (SMTP_USER ou SMTP_PASS ausente).';
    }

    this.logs.unshift(log);
    return log;
  }
}

export const emailService = new EmailNotificationService();
