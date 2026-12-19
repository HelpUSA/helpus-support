// Normalização de telefones/JIDs do WhatsApp (padrão Brasil, compatível com o Bridge Baileys).

export function onlyDigits(value?: string | null): string {
  return String(value || '').replace(/\D/g, '');
}

/** Converte telefone livre ("(83) 99999-1234", "+55 83 9...") em JID @s.whatsapp.net. */
export function phoneToJid(phone?: string | null): string | null {
  let d = onlyDigits(phone);
  if (!d) return null;
  if (!d.startsWith('55') && (d.length === 10 || d.length === 11)) d = `55${d}`;
  if (d.length < 12 || d.length > 13) return null;
  return `${d}@s.whatsapp.net`;
}

/** Chave canônica de comparação: dígitos, removendo o 9º dígito BR quando presente (igual ao Bridge). */
export function canonicalKey(jidOrPhone?: string | null): string {
  const raw = String(jidOrPhone || '');
  const domain = raw.includes('@') ? raw.split('@')[1] : 's.whatsapp.net';
  let d = onlyDigits(raw.split('@')[0]);
  if (domain === 's.whatsapp.net' && d.startsWith('55') && d.length === 13 && d[4] === '9') {
    d = d.slice(0, 4) + d.slice(5);
  }
  return `${d}@${domain === 'lid' ? 'lid' : 's.whatsapp.net'}`;
}

export function buildMatchKeys(jids: Array<string | null | undefined>): Set<string> {
  const keys = new Set<string>();
  for (const j of jids) {
    if (!j) continue;
    const jid = j.includes('@') ? j : phoneToJid(j);
    if (jid) keys.add(canonicalKey(jid));
  }
  return keys;
}
