# Relatório de Auditoria Gerencial Completa — HelpUS Support Hub

- **Data da Auditoria:** 06/12/2026
- **Repositório:** `HelpUSA/helpus-support` (branch `main`, commit das correções `bf70790`)
- **URL de Produção:** `https://support.helpusbr.com`
- **Escopo Auditado:** Código-fonte (`src/`), assets estáticos (`public/`), build de produção (`.next` / `npm run build`), links internos/externos, imagens, vídeos, rotas de página, rotas de API, segurança (Ordens 077/079/080) e suíte automatizada (`npm test`).

---

## 1. Resumo Executivo

| Área | Status | Observações |
| :--- | :---: | :--- |
| **TypeScript (`npx tsc --noEmit`)** | ✅ Aprovado | 0 erros de tipagem |
| **Build de Produção (`npm run build`)** | ✅ Aprovado | Next.js 15.5.26 compilado (21 páginas estáticas + rotas dinâmicas) |
| **Suíte Automatizada (`npm test`)** | ✅ Aprovado | 24/24 scripts de regressão e segurança aprovados (`exit code 0`) |
| **Assets em `public/` (Imagens/HTML)** | ✅ Aprovado | 5/5 arquivos servindo HTTP 200 em produção; vídeos: N/A (nenhum referenciado) |
| **Páginas & Rotas Web** | ✅ Aprovado | `/`, `/portal`, `/demo`, `/superadmin/helpusdev` retornando HTTP 200 |
| **APIs & Segurança (Fail-Closed)** | ✅ Aprovado | `/api/tenants` HTTP 200; rotas autenticadas e control center fail-closed (401/503) |
| **Deploy em Produção** | ✅ Publicado | Push em `main` (`bf70790`) publicado em `https://support.helpusbr.com` |

---

## 2. Problemas Identificados e Correções Aplicadas

### 2.1. Regressão de Segurança P0 em `src/lib/serverAuth.ts` (Ordem 080)
- **Achado:** O commit `32f3648` havia reintroduzido `process.env.NEXT_PUBLIC_SESSION_SECRET`, `process.env.NEXT_PUBLIC_EVENT_HMAC_SECRET` e a chave estática `'helpus_auth_hmac_sha256_internal_server_key_2026_secure'` nas funções `getSessionSecret()` e `getEventHmacSecret()`, fazendo falhar o gate `scripts/test_order080_security_lock.mjs`.
- **Correção:** Removidos os prefixos `NEXT_PUBLIC_*` e o fallback estático em [serverAuth.ts](file:///d:/AntiG/helpus-support/src/lib/serverAuth.ts), restaurando política estrita *fail-closed* em produção (`NODE_ENV === 'production'` ou `VERCEL === '1'`) e chave efêmera aleatória por processo apenas em desenvolvimento/testes.

### 2.2. Regressão de Integridade CAS e Projeção Terminal em `src/lib/store.ts` (Ordens 077 e 079)
- **Achado:** `materializeSignedTicketLifecycle()` e `prepareTicketsForCAS()` haviam sido removidos de [store.ts](file:///d:/AntiG/helpus-support/src/lib/store.ts), quebrando `test_order077_terminal_projection.mjs` e `test_order079_completion_gate_and_cas.mjs`, além de permitir que progresso *stale* (`updateTicketProgress`) sobrescrevesse chamados já concluídos ou gravasse sem reconciliar o blob remoto imutável na primeira tentativa CAS.
- **Correção:** Restauradas `materializeSignedTicketLifecycle()`, `prepareTicketsForCAS()`, leitura do blob imutável (`/git/blobs/${latestSha}`) na primeira tentativa e no retry `409` de `saveGitHubTickets()`, projeção em `getTicketsAsync()` e bloqueio de regressão de progresso em `updateTicketProgress()`.

### 2.3. Suíte de Testes Offline (`scripts/test_order051_ticket_truth.mjs`)
- **Achado:** O script definia `process.env.VERCEL = '1'` sem fornecer `EVENT_HMAC_SECRET` e `SESSION_SECRET` isolados de teste, causando erro `[SECURITY FATAL]` ao executar `npm test` fora da Vercel.
- **Correção:** Adicionada definição isolada de `EVENT_HMAC_SECRET` e `SESSION_SECRET` para o escopo do teste em [test_order051_ticket_truth.mjs](file:///d:/AntiG/helpus-support/scripts/test_order051_ticket_truth.mjs), com restauração completa do ambiente no bloco `finally`.

### 2.4. Configuração de Cache para Assets Reais em `vercel.json`
- **Achado:** `vercel.json` configurava `Cache-Control` apenas para `/assets/(.*)` e `/images/(.*)`, mas os arquivos reais do projeto em `public/` residem em `/uploads/` e `/reports/`.
- **Correção:** Adicionadas regras explícitas de `Cache-Control` para `/uploads/(.*)` e `/reports/(.*)` em [vercel.json](file:///d:/AntiG/helpus-support/vercel.json).

### 2.5. Alteração Pendente de Tenant (`src/lib/tenants.ts`)
- **Achado:** Inclusão local não commitada do tenant `gerentehelpus` (`Gerente Geral HelpUS`, domínio `gerente.helpusbr.com`) em [tenants.ts](file:///d:/AntiG/helpus-support/src/lib/tenants.ts).
- **Ação:** Validada e incluída no commit `bf70790`; verificada em produção via `GET /api/tenants` (`count=65`).

---

## 3. Inventário Auditado (Links, Imagens, Vídeos, Rotas e APIs)

### 3.1. Assets Estáticos (`public/`)
- `/helpus-logo.jpg` — HTTP 200 (`image/jpeg`, 463.759 bytes)
- `/uploads/maryana_ipad_thea_ai.jpeg` — HTTP 200 (`image/jpeg`, 109.169 bytes)
- `/uploads/maryana_login_error_sessionid.jpeg` — HTTP 200 (`image/jpeg`, 68.117 bytes)
- `/uploads/screenshot_crm_circulado.png` — HTTP 200 (`image/png`, 253.201 bytes)
- `/reports/relatorio_chamado_USM-120.html` — HTTP 200 (`text/html`, 253.357 bytes)
- **Vídeos (`.mp4`, `.webm`, `.mov`, `<video>`, `<source>`):** Nenhuma referência encontrada em `src/`.

### 3.2. Páginas App Router
- `/` (`src/app/page.tsx`) — HTTP 200 (17.847 bytes)
- `/portal` (`src/app/portal/page.tsx`) — HTTP 200 (10.940 bytes)
- `/demo` (`src/app/demo/page.tsx`) — HTTP 200 (14.411 bytes)
- `/superadmin/helpusdev` (`src/app/superadmin/helpusdev/page.tsx`) — HTTP 200 (7.975 bytes)

### 3.3. Rotas de API Auditadas
- **Públicas / CORS:**
  - `GET /api/tenants` — HTTP 200 (`success: true`, `count: 65`, inclui `gerentehelpus`)
  - `OPTIONS /api/tenants` — `Access-Control-Allow-Origin: *`
- **Protegidas (Fail-Closed verificado em produção):**
  - `GET /api/auth/session` — HTTP 401
  - `GET /api/tickets` — HTTP 401
  - `POST /api/tickets` (sem autenticação) — HTTP 401
  - `GET /api/superadmin/helpusdev/overview` — HTTP 503 (fail-closed sem configuração de bridge/secret)
  - `GET /api/superadmin/helpusdev/tasks` — HTTP 503
  - `GET /api/superadmin/helpusdev/events` — HTTP 503
  - `GET /api/superadmin/helpusdev/agents` — HTTP 503
  - `GET /api/internal/helpusdev/intents` — HTTP 503

---

## 4. Observações e Recomendações Futuras
1. **ESLint não inicializado (`npm run lint`):** O comando `next lint` abre prompt interativo porque não há arquivo `.eslintrc.json` / `eslint.config.*`. Recomenda-se configurar o ESLint não-interativo no projeto se desejar CI de lint automatizado.
2. **Vercel CLI local:** Neste usuário do Windows (`Administrator`), o Vercel CLI não possui sessão autenticada (`vercel login`); o deploy em produção ocorreu via integração automática da branch `main` no GitHub (`vercel.json` -> `deploymentEnabled.main: true`).
3. **Exposição de `apiKey` em `GET /api/tenants`:** A rota pública `/api/tenants` retorna `ticketStore.getTenants()` contendo o campo `apiKey`. Caso não seja exigido pelo widget cliente, recomenda-se projetar apenas `{ id, name, slug, domain, primaryColor }` em respostas públicas.

---

## 5. Resultados de Testes Executados Após a Última Edição
- `npx tsc --noEmit`: **PASS** (`exit code 0`)
- `npm run build` (`next build`): **PASS** (21/21 páginas estáticas + rotas dinâmicas, `exit code 0`)
- `npm test`: **PASS** (todos os 24 scripts aprovados, incluindo Ordens 031, 035, 039, 041, 048, 050, 051, 053, 054, 056, 057, 059, 060, 063, 065, 067, 068, 072, 077, 079 e 080)
- **E2E Produção (`https://support.helpusbr.com`)**: **19/19 checks aprovados** (`exit code 0`)
