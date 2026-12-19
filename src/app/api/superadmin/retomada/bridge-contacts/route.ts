import { NextRequest, NextResponse } from 'next/server';
import { requireRetomadaSuperAdmin, RETOMADA_NO_STORE } from '@/lib/retomada/auth';
import { searchBridgeContacts } from '@/lib/retomada/bridgeClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET ?q= : busca contatos já conhecidos pelo WhatsApp Bridge (para vincular JID/@lid ao tenant)
export async function GET(req: NextRequest) {
  const guard = requireRetomadaSuperAdmin(req);
  if (!guard.ok) return guard.response;

  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ success: false, error: 'query_too_short' }, { status: 400, headers: RETOMADA_NO_STORE });
  }
  const r = await searchBridgeContacts(q);
  if (!r.ok) {
    return NextResponse.json({ success: false, error: r.error }, { status: 503, headers: RETOMADA_NO_STORE });
  }
  return NextResponse.json({ success: true, contacts: r.data }, { headers: RETOMADA_NO_STORE });
}
