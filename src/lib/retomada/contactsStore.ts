// Persistência local do módulo Retomada (contatos WhatsApp por tenant + log de disparos).
// Arquivos em `data/` (gitignored, contêm telefones = dados pessoais / LGPD).
// Observação: na Vercel o filesystem é somente-leitura; o módulo é local-first (Bridge em loopback).
import fs from 'fs';
import path from 'path';
import { RetomadaContact } from '@/types/retomada';
import { phoneToJid, onlyDigits } from './jid';

function dataDir(): string {
  return process.env.RETOMADA_DATA_DIR || path.join(process.cwd(), 'data');
}
export function contactsFilePath(): string {
  return path.join(dataDir(), 'retomada_contacts.json');
}
export function outreachLogPath(): string {
  return path.join(dataDir(), 'retomada_outreach.jsonl');
}

function atomicWriteJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function readContacts(): Record<string, RetomadaContact> {
  try {
    const raw = fs.readFileSync(contactsFilePath(), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function getContact(tenantId: string): RetomadaContact | undefined {
  return readContacts()[tenantId];
}

export interface ContactUpdate {
  contactName?: string;
  whatsappPhone?: string;
  whatsappJid?: string;
  linkedJids?: string[];
  autoTicket?: boolean;
}

export function sanitizeContactUpdate(tenantId: string, input: ContactUpdate, previous?: RetomadaContact): RetomadaContact {
  const next: RetomadaContact = { ...(previous || {}), tenantId };
  if (input.contactName !== undefined) next.contactName = String(input.contactName).trim().slice(0, 80) || undefined;
  if (input.whatsappPhone !== undefined) {
    const digits = onlyDigits(input.whatsappPhone);
    if (digits && !phoneToJid(digits)) throw new Error('invalid_whatsapp_phone');
    next.whatsappPhone = digits || undefined;
  }
  if (input.whatsappJid !== undefined) {
    const jid = String(input.whatsappJid).trim();
    if (jid && !/^\d{8,20}@(s\.whatsapp\.net|lid)$/.test(jid)) throw new Error('invalid_whatsapp_jid');
    next.whatsappJid = jid || undefined;
  }
  if (!next.whatsappJid && next.whatsappPhone) next.whatsappJid = phoneToJid(next.whatsappPhone) || undefined;
  if (Array.isArray(input.linkedJids)) {
    next.linkedJids = Array.from(new Set(input.linkedJids.map((j) => String(j).trim())
      .filter((j) => /^\d{8,20}@(s\.whatsapp\.net|lid)$/.test(j)))).slice(0, 10);
  }
  if (input.autoTicket !== undefined) next.autoTicket = Boolean(input.autoTicket);
  next.updatedAt = new Date().toISOString();
  return next;
}

export function upsertContact(tenantId: string, input: ContactUpdate): RetomadaContact {
  const all = readContacts();
  const next = sanitizeContactUpdate(tenantId, input, all[tenantId]);
  all[tenantId] = next;
  atomicWriteJson(contactsFilePath(), all);
  return next;
}

export function markTicketed(tenantId: string, inboundTs: string | undefined, ticketId: string, ticketCode: string) {
  const all = readContacts();
  const prev = all[tenantId] || { tenantId };
  all[tenantId] = {
    ...prev,
    lastTicketedInboundTs: inboundTs || prev.lastTicketedInboundTs,
    lastTicketId: ticketId,
    lastTicketCode: ticketCode,
    updatedAt: new Date().toISOString(),
  };
  atomicWriteJson(contactsFilePath(), all);
}

export interface OutreachLogEntry {
  ts: string;
  tenantId: string;
  jid: string;
  text: string;
  templateId?: string;
  status: 'sent' | 'failed';
  error?: string;
  operator?: string;
}

export function appendOutreach(entry: OutreachLogEntry) {
  fs.mkdirSync(path.dirname(outreachLogPath()), { recursive: true });
  fs.appendFileSync(outreachLogPath(), JSON.stringify(entry) + '\n', 'utf8');
}

export function readOutreach(tenantId: string, limit = 200): OutreachLogEntry[] {
  try {
    const lines = fs.readFileSync(outreachLogPath(), 'utf8').split(/\r?\n/);
    const out: OutreachLogEntry[] = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const e = JSON.parse(line);
        if (e?.tenantId === tenantId) out.push(e);
      } catch {}
    }
    return out.slice(-limit);
  } catch {
    return [];
  }
}
