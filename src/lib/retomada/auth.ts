import { NextRequest, NextResponse } from 'next/server';
import { validateServerApiAccess, ServerAuthDecision } from '@/lib/serverAuth';

export const RETOMADA_NO_STORE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
};

/**
 * Acesso exclusivo SuperAdmin. Credenciais aceitas (mesmas do restante do Support Hub):
 *  - Cookie HttpOnly `helpus_session` emitido pelo servidor no login Google (assinado com SESSION_SECRET);
 *  - Header `x-superadmin-secret` igual a process.env.SUPERADMIN_SECRET (operação local/server-to-server).
 */
export function requireRetomadaSuperAdmin(req: NextRequest):
  { ok: true; auth: ServerAuthDecision } | { ok: false; response: NextResponse } {
  const auth = validateServerApiAccess(req.headers);
  if (!auth.authenticated) {
    return { ok: false, response: NextResponse.json(
      { success: false, error: auth.error || 'unauthenticated', hint: 'Faça login Google como SuperAdmin ou informe o SUPERADMIN_SECRET local.' },
      { status: 401, headers: RETOMADA_NO_STORE }) };
  }
  if (!auth.isSuperAdmin) {
    return { ok: false, response: NextResponse.json(
      { success: false, error: 'superadmin_required' }, { status: 403, headers: RETOMADA_NO_STORE }) };
  }
  return { ok: true, auth };
}
