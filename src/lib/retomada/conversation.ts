// Monta a conversa de um tenant a partir do log do WhatsApp Bridge + log local de disparos.
import fs from 'fs';
import { RetomadaContact, RetomadaMessage } from '@/types/retomada';
import { buildMatchKeys, canonicalKey, phoneToJid } from './jid';
import { readOutreach } from './contactsStore';

export function getBridgeLogPath(): string {
  return process.env.WHATSAPP_BRIDGE_LOG || 'D:\\AntiG\\whatsapp-bridge\\messages.jsonl';
}

const MAX_TAIL_BYTES = 8 * 1024 * 1024;

/** Lê apenas o final do arquivo (log cresce indefinidamente). */
function readTail(filePath: string, maxBytes = MAX_TAIL_BYTES): string {
  const stat = fs.statSync(filePath);
  const start = Math.max(0, stat.size - maxBytes);
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(stat.size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    let text = buf.toString('utf8');
    if (start > 0) text = text.slice(text.indexOf('\n') + 1); // descarta linha parcial
    return text;
  } finally {
    fs.closeSync(fd);
  }
}

export function contactJids(contact?: RetomadaContact): string[] {
  if (!contact) return [];
  return [contact.whatsappJid, phoneToJid(contact.whatsappPhone), ...(contact.linkedJids || [])]
    .filter((j): j is string => Boolean(j));
}

export interface ConversationResult {
  messages: RetomadaMessage[];
  bridgeLogAvailable: boolean;
  bridgeLogError?: string;
}

export function loadConversation(tenantId: string, contact?: RetomadaContact, limit = 150): ConversationResult {
  const keys = buildMatchKeys(contactJids(contact));
  const messages: RetomadaMessage[] = [];
  let bridgeLogAvailable = false;
  let bridgeLogError: string | undefined;

  if (keys.size > 0) {
    try {
      const text = readTail(getBridgeLogPath());
      bridgeLogAvailable = true;
      const lines = text.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (!line.trim()) return;
        try {
          const e = JSON.parse(line);
          if (!e?.remoteJid || !keys.has(canonicalKey(e.remoteJid))) return;
          messages.push({
            id: `br-${e.ts}-${idx}`,
            ts: e.ts,
            fromMe: Boolean(e.fromMe),
            remoteJid: e.remoteJid,
            pushName: e.pushName || '',
            text: String(e.text || ''),
            source: 'bridge_log',
          });
        } catch {}
      });
    } catch (err: any) {
      bridgeLogError = err?.code === 'ENOENT' ? 'bridge_log_not_found' : (err?.message || 'bridge_log_read_error');
    }
  }

  // Disparos feitos por este módulo (garante histórico mesmo se o Bridge registrar sob outro JID)
  for (const o of readOutreach(tenantId)) {
    const duplicate = messages.some((m) => m.fromMe && m.text.trim() === o.text.trim() &&
      Math.abs(new Date(m.ts).getTime() - new Date(o.ts).getTime()) < 3 * 60 * 1000);
    if (duplicate) {
      const m = messages.find((x) => x.fromMe && x.text.trim() === o.text.trim());
      if (m) m.templateId = o.templateId;
      continue;
    }
    messages.push({
      id: `out-${o.ts}`,
      ts: o.ts,
      fromMe: true,
      remoteJid: o.jid,
      pushName: 'HelpUS (Retomada)',
      text: o.status === 'failed' ? `⚠️ [FALHA NO ENVIO: ${o.error || 'erro'}] ${o.text}` : o.text,
      source: 'outreach_log',
      templateId: o.templateId,
    });
  }

  messages.sort((a, b) => a.ts.localeCompare(b.ts));
  return { messages: messages.slice(-limit), bridgeLogAvailable, bridgeLogError };
}
