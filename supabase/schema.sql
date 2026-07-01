-- =====================================================================
-- Betfair Paper Trader — Schema (Protocolo 0)
-- Modelo de dados do brief B.L.A.S.T. Aplique no SQL Editor do Supabase.
--
-- Segurança: o cockpit conecta com a ANON KEY e só PRECISA LER.
-- RLS liberado p/ SELECT anônimo (dados fictícios, sem PII).
-- Escrita (seeder / futuro worker) usa a SERVICE_ROLE KEY, que ignora RLS.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- markets ----------
create table if not exists public.markets (
  id          uuid primary key default gen_random_uuid(),
  evento      text not null,
  mercado     text not null,
  selecao     text not null,
  inicio_em   timestamptz,
  status      text not null default 'aberto'
              check (status in ('aberto','suspenso','fechado')),
  criado_em   timestamptz not null default now()
);

-- ---------- ladder_snaps (book observado) ----------
create table if not exists public.ladder_snaps (
  id            uuid primary key default gen_random_uuid(),
  market_id     uuid not null references public.markets(id) on delete cascade,
  selecao       text not null,
  lado          text not null check (lado in ('back','lay')),
  preco         numeric(10,2) not null,
  volume        numeric(14,2) not null default 0,   -- disponível no nível
  tv            numeric(14,2) not null default 0,    -- traded volume observado no nível
  capturado_em  timestamptz not null default now()
);
create index if not exists ladder_snaps_market_idx
  on public.ladder_snaps (market_id, selecao, capturado_em desc);

-- ---------- strategies ----------
create table if not exists public.strategies (
  id           uuid primary key default gen_random_uuid(),
  nome         text not null unique,
  params_json  jsonb not null default '{}'::jsonb,
  ativa        boolean not null default true,
  criada_em    timestamptz not null default now()
);

-- ---------- paper_orders ----------
create table if not exists public.paper_orders (
  id            uuid primary key default gen_random_uuid(),
  market_id     uuid not null references public.markets(id) on delete cascade,
  selecao       text not null,
  lado          text not null check (lado in ('back','lay')),
  preco         numeric(10,2) not null,
  stake         numeric(14,2) not null,
  vol_a_frente  numeric(14,2) not null default 0,    -- fila à frente quando entrou (fill pessimista)
  status        text not null default 'pendente'
                check (status in ('pendente','casada','cancelada')),
  estrategia    text not null,
  criada_em     timestamptz not null default now(),
  casada_em     timestamptz
);
create index if not exists paper_orders_market_idx on public.paper_orders (market_id);
create index if not exists paper_orders_status_idx on public.paper_orders (status);

-- ---------- paper_trades (entrada+saída fechadas) ----------
create table if not exists public.paper_trades (
  id                uuid primary key default gen_random_uuid(),
  market_id         uuid not null references public.markets(id) on delete cascade,
  estrategia        text not null,
  entrada_order_id  uuid references public.paper_orders(id) on delete set null,
  saida_order_id    uuid references public.paper_orders(id) on delete set null,
  pl_bruto          numeric(14,2) not null,   -- ganho de mercado antes de comissão
  comissao          numeric(14,2) not null default 0,
  pl_liquido        numeric(14,2) not null,   -- pl_bruto - comissao
  fechada_em        timestamptz not null default now()
);
create index if not exists paper_trades_estrategia_idx on public.paper_trades (estrategia, fechada_em);

-- ---------- pnl_snaps (série temporal da equity) ----------
create table if not exists public.pnl_snaps (
  id                uuid primary key default gen_random_uuid(),
  estrategia        text not null,
  equity            numeric(14,2) not null,
  pl_realizado      numeric(14,2) not null default 0,
  pl_nao_realizado  numeric(14,2) not null default 0,
  capturado_em      timestamptz not null default now()
);
create index if not exists pnl_snaps_estrategia_idx on public.pnl_snaps (estrategia, capturado_em);

-- =====================================================================
-- RLS — leitura anônima (cockpit). Escrita só via service_role.
-- =====================================================================
alter table public.markets       enable row level security;
alter table public.ladder_snaps  enable row level security;
alter table public.strategies    enable row level security;
alter table public.paper_orders  enable row level security;
alter table public.paper_trades  enable row level security;
alter table public.pnl_snaps     enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'markets','ladder_snaps','strategies','paper_orders','paper_trades','pnl_snaps'
  ] loop
    execute format(
      'drop policy if exists anon_read on public.%I; '
      'create policy anon_read on public.%I for select to anon, authenticated using (true);',
      t, t);
  end loop;
end $$;

-- =====================================================================
-- Realtime — cockpit reage ao vivo nas tabelas que mudam.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['paper_orders','paper_trades','pnl_snaps'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I;', t);
    exception when duplicate_object then null;  -- já está na publicação
    end;
  end loop;
end $$;
