# Betfair Paper Trader

Bot de **trading interno na Betfair Exchange** (back/lay na mesma seleção, lucro pela
variação da odd). Começa 100% em **paper trading**: conecta no stream real, calcula o que
*faria* e loga P&L fictício. Só liga dinheiro real depois de provar edge no papel.

> Especulação, **não** arbitragem. Não há lucro garantido. O bot é ferramenta de teste de
> hipótese — mede-se o edge antes de arriscar.

## Estado atual

**Protocolo 0 (Cockpit + mock)** — ✅
- Cockpit: curva de equity, posições abertas (mark-to-market), log de fills, stats por estratégia.
- Schema Supabase + RLS (leitura anônima) + Realtime nas tabelas que mudam.
- Seeder de uma "sessão" fictícia coerente (inclui a `baseline_nula` como controle).

**Fase 1 (Stream read-only)** — ✅ (modo `mock`; `real` pronto p/ ligar quando houver app key)
- Worker Node 24/7: conecta no stream, monta o **ladder em memória** (merge de deltas), grava `ladder_snaps`.
- Modo `mock` sintetiza preço se movendo — roda sem Betfair. Modo `real` usa o Exchange Stream API.
- Cockpit mostra o painel **Preço ao vivo** (best back/lay + volume, com direção do movimento).

**Fase 2 (Paper Engine)** — ✅
- Fill **pessimista** (só casa quando o traded no preço ultrapassa a fila `vol_a_frente`).
- Estratégias plugáveis: `baseline_nula` (controle) e `v1` (reversão à média). Comissão em todo P&L.
- Gera `paper_orders`/`paper_trades`/`pnl_snaps`; cockpit reage via Realtime.

**Fase 3 (Medir edge)** — ✅ (harness de decisão)
- Métricas por estratégia: win rate, P&L líquido/médio, drawdown, Sharpe, profit factor.
- Painel **Decisão de edge**: compara `v1` vs `baseline_nula` e emite veredito honesto
  (`SEGUE` / `NÃO SEGUE` / `INSUFICIENTE` / `FILL SUSPEITO`). Se a baseline aleatória
  lucra → fill fantasioso, não segue.
- ⚠️ Edge no papel ≠ edge real: só se prova com dados **sem delay** (live key). Rodar semanas.

**Fase 4 (Dinheiro real)** — 🔒 **TRAVADA** (scaffold só). Só destravar se a Fase 3 provar
edge com dados reais. Requer live key + Betting API (placement) + Heartbeat. Ver
`worker/src/exec/` e a trava `REAL_TRADING`.

## Estrutura

```
supabase/schema.sql        # modelo de dados + RLS + Realtime
cockpit/                   # painel React 19 + Vite + Tailwind v4
  src/lib/                 # supabase, tipos, pnl, stats, positions, ladder
  src/hooks/               # Realtime, carga única, polling
  src/components/          # Header, EquityCurve, OpenPositions, FillLog, StrategyStats, LivePrices
  scripts/seed-mock.mjs    # popula dados fake (service_role)
  scripts/apply-schema.mjs # aplica o schema via Postgres (pg)
worker/                    # worker 24/7 (Fase 1) — TypeScript
  src/betfair/             # auth (login) + stream (Exchange Stream API) + tipos
  src/book/orderBook.ts    # ladder em memória, merge de deltas
  src/stream/mockStream.ts # stream sintético (modo mock)
  src/supabase.ts          # escrita de ladder_snaps (service_role)
```

## Setup

1. **Credenciais.** Copie `cockpit/.env.example` para `cockpit/.env.local` e preencha:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Supabase → Settings → API)
   - `SUPABASE_SERVICE_ROLE_KEY` (só servidor — nunca no front)
   - `SUPABASE_DB_PASSWORD` (só para aplicar o schema)

   `.env.local` está no `.gitignore` — **nunca** commite segredos.

2. **Schema** (uma vez):
   ```bash
   cd cockpit
   node --env-file=.env.local scripts/apply-schema.mjs
   ```
   Ou cole `supabase/schema.sql` no **SQL Editor** do Supabase e rode.

3. **Dados fake:**
   ```bash
   npm run seed         # limpa e popula    | npm run seed:clear  para só limpar
   ```

4. **Rodar o cockpit:**
   ```bash
   npm run dev          # http://localhost:5173
   ```

5. **Rodar o worker (Fase 1):**
   ```bash
   cd ../worker
   cp .env.example .env.local   # preencha SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
   npm install
   npm run dev                  # WORKER_MODE=mock → grava ladder_snaps (preço se movendo)
   ```
   Para dados reais: `WORKER_MODE=real` + `BETFAIR_APP_KEY/USERNAME/PASSWORD` +
   `BETFAIR_MARKET_IDS`. ⚠️ Confirme os hosts de auth/stream do `.bet.br` com a Betfair
   e ajuste `BETFAIR_IDENTITY_HOST` / `BETFAIR_STREAM_HOST`.

## A Regra de Ouro (fill pessimista) — vale para a Fase 2

- Ordem simulada **não** casa só porque o preço está disponível.
- Ao entrar, registra-se o **volume à frente** (`vol_a_frente`) na fila daquele nível.
- Só marca como `casada` quando o **volume negociado observado (`tv`)** ultrapassar o que
  estava à frente.
- **Comissão** (`COMISSAO_RATE` em `src/lib/config.ts`) incide sobre todo ganho líquido.
- A estratégia **`baseline_nula`** (entradas aleatórias) é controle: se der lucro no paper,
  o fill engine está fantasioso — conserte antes de confiar na `v1`.

## Segurança

- Cockpit usa só a **anon key** (pública por design, protegida por RLS de leitura).
- **service_role** e **senha do banco** só em `.env.local`, nunca no bundle nem no repo.
- Se essas chaves vazaram, **rotacione** no painel do Supabase (Settings → API / Database).
- Tudo na conta própria (KYC/CPF).
```
