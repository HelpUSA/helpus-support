import { RetomadaTemplate } from '@/types/retomada';

// Mensagens prontas de início de conversa (pós-venda). Placeholders: {nome}, {site}, {dominio}.
export const RETOMADA_TEMPLATES: RetomadaTemplate[] = [
  {
    id: 'checkin_uso',
    label: 'Como está o uso do site?',
    description: 'Check-in geral de satisfação após a entrega.',
    text: 'Olá {nome}, tudo bem? Aqui é da HelpUS 👋\n\nPassando para saber como está sendo a experiência com o site {site} ({dominio}). Está tudo funcionando como esperado?',
  },
  {
    id: 'ajustes',
    label: 'Precisa de algum ajuste?',
    description: 'Oferece ajustes de conteúdo, fotos, textos ou novas seções.',
    text: 'Olá {nome}! 😊 Aqui é da HelpUS.\n\nGostaria de fazer algum ajuste no site {site}? Pode ser atualização de textos, fotos, horários, serviços ou uma nova seção. É só me contar por aqui que eu já abro o chamado para a nossa equipe.',
  },
  {
    id: 'feedback_clientes',
    label: 'Retorno dos clientes/pacientes',
    description: 'Pergunta se o público final tem dado feedback.',
    text: 'Oi {nome}, tudo certo? Aqui é da HelpUS.\n\nOs seus clientes/pacientes têm comentado algo sobre o site {dominio}? Algum ponto que poderia ficar mais claro ou mais fácil de usar?',
  },
  {
    id: 'novidades',
    label: 'Novidades e melhorias',
    description: 'Apresenta melhorias opcionais (upsell leve).',
    text: 'Olá {nome}! Aqui é da HelpUS 🚀\n\nTemos algumas melhorias que podem ajudar o {site}: botão de WhatsApp com mensagem pronta, agendamento online, SEO local no Google e relatório de visitas. Quer que eu te explique alguma delas?',
  },
  {
    id: 'canal_suporte',
    label: 'Lembrete do canal de suporte',
    description: 'Reforça como abrir chamados.',
    text: 'Oi {nome}, aqui é da HelpUS.\n\nLembrando que você pode pedir qualquer ajuste no {site} respondendo aqui mesmo ou pelo portal https://support.helpusbr.com/portal. Precisa de algo hoje?',
  },
];

export function renderTemplate(text: string, vars: { nome?: string; site?: string; dominio?: string }): string {
  return text
    .replace(/\{nome\}/g, vars.nome || 'tudo bem')
    .replace(/\{site\}/g, vars.site || 'seu site')
    .replace(/\{dominio\}/g, vars.dominio || '');
}

export function firstName(name?: string): string | undefined {
  if (!name) return undefined;
  const parts = name.trim().split(/\s+/);
  if (/^(dr|dra|sr|sra)\.?$/i.test(parts[0]) && parts[1]) return `${parts[0]} ${parts[1]}`;
  return parts[0];
}
