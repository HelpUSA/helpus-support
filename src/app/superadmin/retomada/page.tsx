'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Ticket as TicketIcon,
  Wifi,
  WifiOff,
  AlertTriangle,
} from 'lucide-react';
import type { RetomadaAnalysis, RetomadaContact, RetomadaMessage, RetomadaTemplate } from '@/types/retomada';

interface TenantItem {
  id: string;
  name: string;
  domain: string;
  primaryColor?: string;
  contact: RetomadaContact | null;
}

interface BridgeStatus {
  reachable: boolean;
  connected: boolean;
  me?: { id?: string; name?: string; lid?: string } | null;
  baseUrl: string;
  error?: string;
}

interface BridgeContact {
  remote_jid: string;
  phone: string;
  display_name: string;
}

function renderTemplateClient(text: string, vars: { nome?: string; site?: string; dominio?: string }) {
  return text
    .replace(/\{nome\}/g, vars.nome || 'tudo bem')
    .replace(/\{site\}/g, vars.site || 'seu site')
    .replace(/\{dominio\}/g, vars.dominio || '');
}

export default function SuperAdminRetomadaPage() {
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [templates, setTemplates] = useState<RetomadaTemplate[]>([]);
  const [bridge, setBridge] = useState<BridgeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [superAdminSecret, setSuperAdminSecret] = useState('');

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('neuro.eduardomagalhaes');

  // Form de contato do tenant selecionado
  const [contactName, setContactName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [whatsappJid, setWhatsappJid] = useState('');
  const [autoTicket, setAutoTicket] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  // Busca de contatos no Bridge
  const [bridgeQuery, setBridgeQuery] = useState('');
  const [bridgeContacts, setBridgeContacts] = useState<BridgeContact[]>([]);
  const [searchingBridge, setSearchingBridge] = useState(false);

  // Conversa e disparo
  const [messages, setMessages] = useState<RetomadaMessage[]>([]);
  const [analysis, setAnalysis] = useState<RetomadaAnalysis | null>(null);
  const [loadingConv, setLoadingConv] = useState(false);
  const [composer, setComposer] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (superAdminSecret.trim()) h['x-superadmin-secret'] = superAdminSecret.trim();
    return h;
  }, [superAdminSecret]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/superadmin/retomada', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAuthError(data.hint || data.error || `HTTP ${res.status}`);
        return;
      }
      setTenants(data.tenants || []);
      setTemplates(data.templates || []);
      setBridge(data.bridge || null);
    } catch (e: any) {
      setAuthError(e?.message || 'Erro ao carregar módulo de Retomada');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedId) || tenants[0] || null,
    [tenants, selectedId]
  );

  const loadConversation = useCallback(async (tenantId: string) => {
    if (!tenantId) return;
    setLoadingConv(true);
    try {
      const res = await fetch(`/api/superadmin/retomada/conversation?tenantId=${encodeURIComponent(tenantId)}`, {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessages(data.messages || []);
        setAnalysis(data.analysis || null);
        if (data.autoTicket?.created) {
          setFeedback({ type: 'ok', text: `Chamado automático ${data.autoTicket.code} aberto pela regra de Retomada!` });
        }
      }
    } catch {}
    finally {
      setLoadingConv(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    if (!selectedTenant) return;
    const c = selectedTenant.contact;
    setContactName(c?.contactName || '');
    setWhatsappPhone(c?.whatsappPhone || '');
    setWhatsappJid(c?.whatsappJid || '');
    setAutoTicket(Boolean(c?.autoTicket));
    loadConversation(selectedTenant.id);
  }, [selectedTenant, loadConversation]);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter((t) =>
      t.name.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q) ||
      t.domain.toLowerCase().includes(q) ||
      (t.contact?.whatsappPhone || '').includes(q)
    );
  }, [tenants, search]);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    setSavingContact(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/superadmin/retomada', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          contactName,
          whatsappPhone,
          whatsappJid,
          autoTicket,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'err', text: `Erro ao salvar contato: ${data.error}` });
        return;
      }
      setFeedback({ type: 'ok', text: 'Contato WhatsApp salvo para este tenant.' });
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Erro de rede ao salvar contato.' });
    } finally {
      setSavingContact(false);
    }
  };

  const handleSearchBridge = async () => {
    if (bridgeQuery.trim().length < 2) return;
    setSearchingBridge(true);
    try {
      const res = await fetch(`/api/superadmin/retomada/bridge-contacts?q=${encodeURIComponent(bridgeQuery.trim())}`, {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) setBridgeContacts(data.contacts || []);
    } catch {}
    finally {
      setSearchingBridge(false);
    }
  };

  const handleSend = async () => {
    if (!selectedTenant || !composer.trim()) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/superadmin/retomada/send', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          text: composer.trim(),
          templateId: selectedTemplateId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'err', text: `Falha no envio via Bridge: ${data.error}` });
        return;
      }
      setComposer('');
      setSelectedTemplateId(undefined);
      setFeedback({ type: 'ok', text: 'Mensagem disparada pelo WhatsApp Bridge!' });
      await loadConversation(selectedTenant.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Erro ao enviar mensagem.' });
    } finally {
      setSending(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!selectedTenant) return;
    setCreatingTicket(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/superadmin/retomada/ticket', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          tenantId: selectedTenant.id,
          title: analysis?.suggestedTitle,
          category: analysis?.category,
          priority: analysis?.priority,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'err', text: `Erro ao abrir chamado: ${data.error}` });
        return;
      }
      setFeedback({ type: 'ok', text: `Chamado ${data.ticket.code} aberto e vinculado a ${selectedTenant.name}!` });
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Erro ao abrir chamado.' });
    } finally {
      setCreatingTicket(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/portal" className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-400" />
              Retomada & Pós-Venda Proativa (WhatsApp)
            </h1>
            <p className="text-xs text-slate-400">
              Disparo direto via WhatsApp Bridge (127.0.0.1:8788) com abertura de chamado vinculada ao tenant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
              bridge?.connected
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
            }`}
          >
            {bridge?.connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {bridge?.connected ? `Bridge Online (${bridge.me?.name || 'WhatsApp'})` : 'Bridge Offline / Localhost'}
          </span>
          <button
            onClick={loadOverview}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </header>

      {/* Auth Gate */}
      {authError && (
        <div className="max-w-xl mx-auto mt-10 p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
          <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Acesso restrito ao SuperAdmin ({authError})
          </div>
          <p className="text-xs text-slate-400">
            Faça login com Google SuperAdmin no <Link href="/portal" className="text-indigo-400 underline">/portal</Link> ou informe o <code className="text-slate-200">SUPERADMIN_SECRET</code> local:
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              value={superAdminSecret}
              onChange={(e) => setSuperAdminSecret(e.target.value)}
              placeholder="SUPERADMIN_SECRET"
              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs"
            />
            <button onClick={loadOverview} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-semibold">
              Entrar
            </button>
          </div>
        </div>
      )}

      {/* Main Contact-Style Workspace */}
      {!authError && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Coluna Esquerda: Lista de Clientes/Sites */}
          <aside className="lg:col-span-4 xl:col-span-3 border-r border-slate-800 bg-slate-900/40 flex flex-col max-h-[calc(100vh-65px)]">
            <div className="p-3 border-b border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar cliente, site ou telefone..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
              {filteredTenants.map((t) => {
                const active = selectedTenant?.id === t.id;
                const hasPhone = Boolean(t.contact?.whatsappJid || t.contact?.whatsappPhone);
                return (
                  <button
                    key={t.id}
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-2 ${
                      active ? 'bg-emerald-500/10 border-l-2 border-emerald-400' : 'hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{t.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{t.domain}</div>
                      {t.contact?.whatsappPhone && (
                        <div className="text-[11px] text-emerald-400 mt-0.5 flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {t.contact.whatsappPhone}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 w-2 h-2 rounded-full mt-1.5 ${hasPhone ? 'bg-emerald-400' : 'bg-slate-700'}`}
                      title={hasPhone ? 'WhatsApp configurado' : 'Sem WhatsApp'}
                    />
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Coluna Direita: Configuração + Templates + Conversa + Ticket */}
          <main className="lg:col-span-8 xl:col-span-9 flex flex-col max-h-[calc(100vh-65px)] overflow-y-auto p-4 sm:p-6 space-y-4">
            {feedback && (
              <div
                className={`px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2 border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                }`}
              >
                {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                {feedback.text}
              </div>
            )}

            {selectedTenant && (
              <>
                {/* Card do Cliente + WhatsApp */}
                <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-white">{selectedTenant.name}</h2>
                      <a
                        href={selectedTenant.domain.startsWith('http') ? selectedTenant.domain : `https://${selectedTenant.domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-indigo-400 hover:underline inline-flex items-center gap-1"
                      >
                        {selectedTenant.domain} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    {selectedTenant.contact?.lastTicketCode && (
                      <span className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                        Último chamado: <strong>{selectedTenant.contact.lastTicketCode}</strong>
                      </span>
                    )}
                  </div>

                  <form onSubmit={handleSaveContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-800/80">
                    <input
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Nome (ex: Dr. Eduardo)"
                      className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value)}
                      placeholder="WhatsApp (ex: 5583999999999)"
                      className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      value={whatsappJid}
                      onChange={(e) => setWhatsappJid(e.target.value)}
                      placeholder="JID opcional (@s.whatsapp.net ou @lid)"
                      className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoTicket}
                          onChange={(e) => setAutoTicket(e.target.checked)}
                          className="rounded border-slate-700"
                        />
                        Auto-ticket
                      </label>
                      <button
                        type="submit"
                        disabled={savingContact}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-xs font-semibold"
                      >
                        {savingContact ? 'Salvando...' : 'Salvar'}
                      </button>
                    </div>
                  </form>

                  {/* Busca rápida no Bridge */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      value={bridgeQuery}
                      onChange={(e) => setBridgeQuery(e.target.value)}
                      placeholder="Buscar contato já salvo no WhatsApp Bridge (ex: Eduardo)..."
                      className="flex-1 min-w-[220px] bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSearchBridge}
                      disabled={searchingBridge}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs"
                    >
                      {searchingBridge ? 'Buscando...' : 'Buscar no Bridge'}
                    </button>
                    {bridgeContacts.length > 0 && (
                      <div className="w-full flex flex-wrap gap-1.5 pt-1">
                        {bridgeContacts.slice(0, 6).map((bc) => (
                          <button
                            key={bc.remote_jid}
                            type="button"
                            onClick={() => {
                              setContactName(contactName || bc.display_name);
                              setWhatsappJid(bc.remote_jid);
                              if (!bc.remote_jid.endsWith('@lid')) setWhatsappPhone(bc.phone);
                              setBridgeContacts([]);
                            }}
                            className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800 hover:bg-emerald-600/30 border border-slate-700"
                          >
                            {bc.display_name} ({bc.remote_jid})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* Templates Prontos */}
                <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    Opções Prontas de Início de Conversa (Pós-Venda)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedTemplateId(tpl.id);
                          setComposer(
                            renderTemplateClient(tpl.text, {
                              nome: contactName || selectedTenant.name,
                              site: selectedTenant.name,
                              dominio: selectedTenant.domain,
                            })
                          );
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs border transition-colors ${
                          selectedTemplateId === tpl.id
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300'
                        }`}
                        title={tpl.description}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </section>

                {/* Conversa + Análise + Abertura de Ticket */}
                <section className="grid grid-cols-1 xl:grid-cols-3 gap-4 flex-1">
                  <div className="xl:col-span-2 bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col min-h-[340px]">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                      <span className="text-xs font-semibold text-slate-200">Conversa WhatsApp</span>
                      <button
                        type="button"
                        onClick={() => loadConversation(selectedTenant.id)}
                        className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3 h-3 ${loadingConv ? 'animate-spin' : ''}`} /> Atualizar conversa
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-2 max-h-[320px] pr-1">
                      {messages.length === 0 && (
                        <p className="text-xs text-slate-500 text-center py-8">
                          Nenhuma mensagem encontrada para este contato no log do Bridge.
                        </p>
                      )}
                      {messages.map((m) => (
                        <div key={m.id} className={`flex ${m.fromMe ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs whitespace-pre-wrap ${
                              m.fromMe
                                ? 'bg-emerald-600/25 border border-emerald-500/30 text-emerald-50'
                                : 'bg-slate-800 border border-slate-700 text-slate-100'
                            }`}
                          >
                            <div className="text-[10px] text-slate-400 mb-0.5">
                              {m.fromMe ? 'HelpUS' : m.pushName || 'Cliente'} • {new Date(m.ts).toLocaleString('pt-BR')}
                            </div>
                            {m.text}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 mt-3 border-t border-slate-800 flex gap-2">
                      <textarea
                        rows={2}
                        value={composer}
                        onChange={(e) => setComposer(e.target.value)}
                        placeholder="Escolha um template acima ou escreva a mensagem para disparar pelo WhatsApp Bridge..."
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs resize-none"
                      />
                      <button
                        type="button"
                        onClick={handleSend}
                        disabled={sending || !composer.trim()}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 self-end"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sending ? 'Enviando...' : 'Disparar'}
                      </button>
                    </div>
                  </div>

                  {/* Painel Lateral: Classificação & Abertura de Ticket */}
                  <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                        <Bot className="w-4 h-4 text-indigo-400" />
                        Análise da Resposta
                      </div>
                      {analysis ? (
                        <div className="space-y-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Intenção:</span>
                            <span className="font-mono text-indigo-300">{analysis.intent}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Confiança:</span>
                            <span>{Math.round(analysis.confidence * 100)}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Sugestão:</span>
                            <span className={analysis.suggestTicket ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                              {analysis.suggestTicket ? `Abrir ticket (${analysis.category})` : 'Sem demanda detectada'}
                            </span>
                          </div>
                          {analysis.matchedKeywords.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-1">
                              {analysis.matchedKeywords.map((k) => (
                                <span key={k} className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300">
                                  {k}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">Sem análise disponível.</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCreateTicket}
                      disabled={creatingTicket}
                      className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <TicketIcon className="w-4 h-4" />
                      {creatingTicket ? 'Abrindo chamado...' : 'Abrir Chamado para este Tenant'}
                    </button>
                  </div>
                </section>
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
