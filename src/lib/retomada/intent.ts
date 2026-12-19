// Classificação das respostas do cliente para sugerir/abrir chamado.
// Motor atual: heurística por palavras-chave (determinística, sem custo de API).
// Ponto de extensão: substituir `analyzeConversation` por um classificador de IA mantendo o mesmo contrato.
import { RetomadaAnalysis, RetomadaMessage } from '@/types/retomada';

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const BUG = ['erro', 'bug', 'nao funciona', 'nao esta funcionando', 'parou', 'nao abre', 'nao carrega', 'travou', 'travando',
  'fora do ar', 'caiu', 'quebrado', 'quebrou', 'problema', 'lento', 'sumiu', 'nao aparece', 'pagina branca'];
const ADJUST = ['ajuste', 'ajustar', 'alterar', 'alteracao', 'mudar', 'mudanca', 'trocar', 'incluir', 'adicionar', 'acrescentar',
  'atualizar', 'atualizacao', 'colocar', 'tirar', 'remover', 'corrigir', 'melhorar', 'nova secao', 'novo servico', 'foto', 'texto',
  'endereco', 'telefone', 'horario', 'preco', 'valor', 'gostaria de', 'preciso de', 'queria'];
const POSITIVE = ['tudo certo', 'tudo bem', 'tudo otimo', 'otimo', 'perfeito', 'funcionando', 'show', 'top', 'excelente',
  'obrigado', 'obrigada', 'satisfeito', 'satisfeita', 'muito bom', 'gostei', 'esta otimo', 'ta otimo', 'tudo ok', 'nada por enquanto'];
const QUESTION = ['como faco', 'como faz', 'duvida', 'consigo', 'e possivel', 'da para', 'quanto custa', 'onde vejo'];

function hits(text: string, list: string[]): string[] {
  return list.filter((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/ /g, '\\s+')}([^a-z0-9]|$)`).test(text));
}

/** Analisa as mensagens recebidas depois do último disparo nosso (janela de resposta). */
export function analyzeConversation(messages: RetomadaMessage[]): RetomadaAnalysis {
  const lastOutIdx = messages.map((m) => m.fromMe).lastIndexOf(true);
  let inbound = messages.slice(lastOutIdx + 1).filter((m) => !m.fromMe);
  if (inbound.length === 0) inbound = messages.filter((m) => !m.fromMe).slice(-5);
  const relevant = inbound.filter((m) => !/^\[(audioMessage|imageMessage|stickerMessage|videoMessage)\]$/.test(m.text.trim()));

  const base: RetomadaAnalysis = {
    intent: 'no_signal', confidence: 0, suggestTicket: false, autoEligible: false,
    category: 'support', priority: 'low', matchedKeywords: [], analyzedInbound: relevant.length,
    latestInboundTs: inbound[inbound.length - 1]?.ts, engine: 'keyword_heuristic_v1',
  };
  if (relevant.length === 0) return base;

  // Remove o prefixo de áudio transcrito do Bridge: [AUDIO:arquivo.ogg] 🎤 "texto"
  const joined = normalize(relevant.map((m) => m.text.replace(/^\[AUDIO:[^\]]+\]\s*🎤\s*/, '')).join(' \n '));
  const bug = hits(joined, BUG);
  const adjust = hits(joined, ADJUST);
  const positive = hits(joined, POSITIVE);
  const question = hits(joined, QUESTION).concat(joined.includes('?') ? ['?'] : []);
  const excerpt = relevant.map((m) => m.text).join('\n').slice(0, 1200);
  const firstLine = relevant[relevant.length - 1].text.replace(/^\[AUDIO:[^\]]+\]\s*🎤\s*/, '').replace(/\s+/g, ' ').trim();

  if (bug.length > 0) {
    return { ...base, intent: 'bug_report', confidence: Math.min(1, 0.55 + 0.15 * bug.length), suggestTicket: true,
      autoEligible: true, category: 'bug', priority: 'high', matchedKeywords: bug, excerpt,
      suggestedTitle: `[Retomada WhatsApp] Problema relatado: ${firstLine.slice(0, 70)}` };
  }
  if (adjust.length > 0) {
    return { ...base, intent: 'needs_adjustment', confidence: Math.min(1, 0.5 + 0.12 * adjust.length), suggestTicket: true,
      autoEligible: adjust.length >= 1 && positive.length <= adjust.length, category: 'feature', priority: 'medium',
      matchedKeywords: adjust, excerpt, suggestedTitle: `[Retomada WhatsApp] Ajuste solicitado: ${firstLine.slice(0, 70)}` };
  }
  if (question.length > 0) {
    return { ...base, intent: 'question', confidence: 0.45, suggestTicket: true, autoEligible: false,
      category: 'question', priority: 'low', matchedKeywords: question, excerpt,
      suggestedTitle: `[Retomada WhatsApp] Dúvida do cliente: ${firstLine.slice(0, 70)}` };
  }
  if (positive.length > 0) {
    return { ...base, intent: 'positive', confidence: Math.min(1, 0.5 + 0.1 * positive.length), matchedKeywords: positive, excerpt };
  }
  return { ...base, excerpt };
}
