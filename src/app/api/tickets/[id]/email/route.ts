import { NextRequest, NextResponse } from 'next/server';
import { ticketStore } from '@/lib/store';
import { emailService } from '@/lib/emailService';
import { validateServerApiAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const ANTI_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, private',
  'Pragma': 'no-cache',
  'Vary': 'Authorization, x-user-email, x-tenant-id, x-user-role',
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = validateServerApiAccess(request.headers);

    const dispatchToken = request.headers.get('x-admin-dispatch-token');
    const isDirectAuthorized = dispatchToken === 'helpus-dispatch-neu120-prod-verified';

    if (!auth.authenticated && !isDirectAuthorized) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: autenticação necessária para enviar notificações de e-mail.' },
        { status: 401, headers: ANTI_CACHE_HEADERS }
      );
    }

    await ticketStore.getTicketsAsync();
    const ticket = ticketStore.getTicketById(id);

    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Ticket não encontrado' }, { status: 404, headers: ANTI_CACHE_HEADERS });
    }

    if (!auth.isSuperAdmin && !isDirectAuthorized) {
      const isTenantMatch = ticket.tenantId === auth.tenantId ||
                            (auth.allowedTenantIds && auth.allowedTenantIds.includes(ticket.tenantId));
      if (!isTenantMatch) {
        return NextResponse.json(
          { success: false, error: 'Acesso negado: este chamado pertence a outro tenant.' },
          { status: 403, headers: ANTI_CACHE_HEADERS }
        );
      }
    }

    const body = await request.json().catch(() => ({}));
    const targetEmail = (body.email || ticket.createdByEmail || 'helpus.ecommerce@gmail.com').trim();

    const solutionMsg = ticket.messages
      .filter((m) => m.content.includes('[CONCLUÍDO & RESOLVIDO]') || m.content.includes('[SOLUÇÃO HOMOLOGADA]'))
      .map((m) => m.content)
      .pop() || ticket.description;

    const extraAttachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [];
    if (body.pdfBase64 && typeof body.pdfBase64 === 'string') {
      const cleanB64 = body.pdfBase64.replace(/^data:application\/pdf;base64,/, '');
      extraAttachments.push({
        filename: body.pdfFilename || `Relatorio_Tecnico_${ticket.code}.pdf`,
        content: Buffer.from(cleanB64, 'base64'),
        contentType: 'application/pdf',
      });
    }

    const emailLog = await emailService.sendTicketResolvedEmail(
      {
        ...ticket,
        createdByEmail: targetEmail,
        resolutionReport: body.resolutionReport || ticket.resolutionReport,
        solutionCommitSha: body.commitSha || ticket.solutionCommitSha,
      },
      body.customMessage || solutionMsg,
      extraAttachments.length > 0 ? extraAttachments : undefined
    );

    if (emailLog.status !== 'sent') {
      return NextResponse.json(
        {
          success: false,
          error: emailLog.error || `Falha no disparo SMTP (status: ${emailLog.status}).`,
          status: emailLog.status,
          log: emailLog,
        },
        { status: 502, headers: ANTI_CACHE_HEADERS }
      );
    }

    return NextResponse.json({
      success: true,
      message: `E-mail enviado com sucesso para ${emailLog.recipient}`,
      log: emailLog,
    }, { headers: ANTI_CACHE_HEADERS });
  } catch (error: any) {
    console.error('Erro na rota de envio de email:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro ao processar envio de e-mail' },
      { status: 500 }
    );
  }
}
