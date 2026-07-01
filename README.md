# Betfair Paper Trader

Bot de **trading interno na Betfair Exchange** (back/lay na mesma seleção, lucro pela
variação da odd). Começa 100% em **paper trading**: conecta no stream real, calcula o que
*faria* e loga P&L fictício. Só liga dinheiro real depois de provar edge no papel.

> Especulação, **não** arbitragem. Não há lucro garantido. O bot é ferramenta de teste de
> hipótese — mede-se o edge antes de arriscar.

## Estado atual — Protocolo 0 (Cockpit + mock)

Painel React lendo P&L **fake** do Supabase (Realtime). Valida a UX. **Zero Betfair.**

- ✅ Cockpit: curva de equity, posições abertas (mark-to-market), log de fills, stats por estratégia.
- ✅ Schema Supabase + RLS (leitura anônima) + Realtime nas tabelas que mudam.
- ✅ Seeder de uma "sessão" fictícia coerente (inclui a `baseline_nula` como controle).

Próximas fases (ver `betfair-paper-trader-brief.md`): 1) stream read-only · 2) paper engine
com fill **pessimista** · 3) medir edge · 4) dinheiro real (só se a Fase 3 provar edge).

## Estrutura

```
supabase/schema.sql        # modelo de dados + RLS + Realtime
cockpit/                   # painel React 19 + Vite + Tailwind v4
  src/lib/                 # supabase, tipos, pnl (mark-to-market), stats, positions
  src/hooks/               # Realtime + carga única
  src/components/          # Header, EquityCurve, OpenPositions, FillLog, StrategyStats
  scripts/seed-mock.mjs    # popula dados fake (service_role)
  scripts/apply-schema.mjs # aplica o schema via Postgres (pg)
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
