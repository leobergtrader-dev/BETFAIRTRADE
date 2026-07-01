// Seeder de dados FAKE para o Protocolo 0.
// Popula o Supabase com uma "sessão" fictícia coerente: estratégias, mercados,
// ladder, ordens, trades e a série temporal de P&L (curva de equity).
//
// Uso (de dentro de cockpit/):
//   npm run seed          # limpa e popula
//   npm run seed:clear    # só limpa
//
// Lê credenciais de .env.local via `node --env-file` (ver package.json).
// Usa a SERVICE_ROLE KEY — ignora RLS. NUNCA exponha essa chave no front.

import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'

const url = process.env.VITE_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Faltam VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY no .env.local')
  process.exit(1)
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } })

const ZERO = '00000000-0000-0000-0000-000000000000'
const COMISSAO = 0.065
const BANKROLL = 1000

// RNG determinístico (mulberry32) — reruns parecidos.
let _s = 0x9e3779b9
const rnd = () => {
  _s |= 0
  _s = (_s + 0x6d2b79f5) | 0
  let t = Math.imul(_s ^ (_s >>> 15), 1 | _s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const between = (a, b) => a + (b - a) * rnd()
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const round2 = (n) => Math.round(n * 100) / 100

const NOW = Date.now()
const HOUR = 3600_000
const iso = (ms) => new Date(ms).toISOString()

async function limpar() {
  // Ordem respeita as FKs.
  for (const t of ['paper_trades', 'paper_orders', 'ladder_snaps', 'pnl_snaps', 'markets', 'strategies']) {
    const { error } = await db.from(t).delete().neq('id', ZERO)
    if (error) throw new Error(`limpar ${t}: ${error.message}`)
  }
  console.log('· limpo')
}

async function inserir(tabela, linhas) {
  if (!linhas.length) return
  const { error } = await db.from(tabela).insert(linhas)
  if (error) throw new Error(`inserir ${tabela}: ${error.message}`)
  console.log(`· ${tabela}: ${linhas.length}`)
}

async function popular() {
  // ---- estratégias ----
  const estrategias = [
    { nome: 'baseline_nula', mean: -0.4, vol: 6, params: { tipo: 'aleatoria' } },
    { nome: 'v1', mean: 0.9, vol: 5, params: { tipo: 'reversao_media', janela: 20 } },
  ]
  await inserir(
    'strategies',
    estrategias.map((e) => ({ id: randomUUID(), nome: e.nome, params_json: e.params, ativa: true })),
  )

  // ---- mercados (pré-jogo) ----
  const jogos = [
    ['Brasil x Argentina', 'Match Odds', 'Brasil'],
    ['Palmeiras x Flamengo', 'Match Odds', 'Palmeiras'],
    ['Real Madrid x Barcelona', 'Match Odds', 'Real Madrid'],
    ['Man City x Liverpool', 'Match Odds', 'Man City'],
    ['Inter x Milan', 'Match Odds', 'Inter'],
  ]
  const markets = jogos.map(([evento, mercado, selecao]) => ({
    id: randomUUID(),
    evento,
    mercado,
    selecao,
    inicio_em: iso(NOW + between(1, 8) * HOUR),
    status: 'aberto',
  }))
  await inserir('markets', markets)

  // preço "atual" por mercado (usado no mark-to-market)
  const precoAtual = new Map(markets.map((m) => [m.id, round2(between(1.6, 3.4))]))

  // ---- ladder_snaps (alguns níveis recentes por mercado) ----
  const ladder = []
  for (const m of markets) {
    const base = precoAtual.get(m.id)
    for (let k = 0; k < 3; k++) {
      const t = NOW - k * 5 * 60_000
      ladder.push({
        id: randomUUID(),
        market_id: m.id,
        selecao: m.selecao,
        lado: 'back',
        preco: round2(base + between(-0.04, 0.04)),
        volume: round2(between(50, 800)),
        tv: round2(between(1000, 40000)),
        capturado_em: iso(t),
      })
      ladder.push({
        id: randomUUID(),
        market_id: m.id,
        selecao: m.selecao,
        lado: 'lay',
        preco: round2(base + 0.02 + between(0, 0.04)),
        volume: round2(between(50, 800)),
        tv: round2(between(1000, 40000)),
        capturado_em: iso(t),
      })
    }
  }
  await inserir('ladder_snaps', ladder)

  // ---- paper_orders ----
  const orders = []
  // posições ABERTAS: 'casada' e que NÃO viram trade => aparecem no painel m2m
  for (let i = 0; i < 7; i++) {
    const m = pick(markets)
    const e = pick(estrategias)
    const casadaEm = NOW - between(5, 90) * 60_000
    orders.push({
      id: randomUUID(),
      market_id: m.id,
      selecao: m.selecao,
      lado: pick(['back', 'lay']),
      preco: round2(precoAtual.get(m.id) + between(-0.15, 0.15)),
      stake: round2(between(10, 60)),
      vol_a_frente: round2(between(20, 400)),
      status: 'casada',
      estrategia: e.nome,
      criada_em: iso(casadaEm - between(1, 30) * 60_000),
      casada_em: iso(casadaEm),
    })
  }
  // pendentes (ainda na fila — fill pessimista esperando tv ultrapassar vol_a_frente)
  for (let i = 0; i < 4; i++) {
    const m = pick(markets)
    const e = pick(estrategias)
    orders.push({
      id: randomUUID(),
      market_id: m.id,
      selecao: m.selecao,
      lado: pick(['back', 'lay']),
      preco: round2(precoAtual.get(m.id) + between(-0.2, 0.2)),
      stake: round2(between(10, 60)),
      vol_a_frente: round2(between(100, 600)),
      status: 'pendente',
      estrategia: e.nome,
      criada_em: iso(NOW - between(1, 40) * 60_000),
      casada_em: null,
    })
  }
  // canceladas
  for (let i = 0; i < 3; i++) {
    const m = pick(markets)
    const e = pick(estrategias)
    orders.push({
      id: randomUUID(),
      market_id: m.id,
      selecao: m.selecao,
      lado: pick(['back', 'lay']),
      preco: round2(precoAtual.get(m.id) + between(-0.2, 0.2)),
      stake: round2(between(10, 60)),
      vol_a_frente: round2(between(100, 600)),
      status: 'cancelada',
      estrategia: e.nome,
      criada_em: iso(NOW - between(1, 120) * 60_000),
      casada_em: null,
    })
  }
  await inserir('paper_orders', orders)

  // ---- paper_trades + pnl_snaps (curva de equity coerente) ----
  const WINDOW = 8 * HOUR
  const trades = []
  const realizadoAcum = {} // estrategia -> [{t, acum}]

  for (const e of estrategias) {
    realizadoAcum[e.nome] = []
    let acum = 0
    const n = 38
    for (let i = 0; i < n; i++) {
      const t = NOW - WINDOW + (WINDOW * (i + 1)) / (n + 1) + between(-3, 3) * 60_000
      // P&L bruto ~ normal(mean, vol) via soma de uniformes
      const g = (rnd() + rnd() + rnd() - 1.5) * e.vol + e.mean
      const plBruto = round2(g)
      const comissao = plBruto > 0 ? round2(plBruto * COMISSAO) : 0
      const plLiquido = round2(plBruto - comissao)
      acum += plLiquido
      const m = pick(markets)
      trades.push({
        id: randomUUID(),
        market_id: m.id,
        estrategia: e.nome,
        entrada_order_id: null,
        saida_order_id: null,
        pl_bruto: plBruto,
        comissao,
        pl_liquido: plLiquido,
        fechada_em: iso(t),
      })
      realizadoAcum[e.nome].push({ t, acum: round2(acum) })
    }
  }
  await inserir('paper_trades', trades)

  // pnl_snaps: amostra a cada ~10min; equity = BANKROLL + realizado(t) + ruído não realizado
  const snaps = []
  const STEP = 10 * 60_000
  for (const e of estrategias) {
    const serie = realizadoAcum[e.nome]
    for (let t = NOW - WINDOW; t <= NOW; t += STEP) {
      let realizado = 0
      for (const p of serie) if (p.t <= t) realizado = p.acum
      const naoRealizado = round2(between(-3, 3))
      snaps.push({
        id: randomUUID(),
        estrategia: e.nome,
        equity: round2(BANKROLL + realizado + naoRealizado),
        pl_realizado: round2(realizado),
        pl_nao_realizado: naoRealizado,
        capturado_em: iso(t),
      })
    }
  }
  await inserir('pnl_snaps', snaps)
}

async function main() {
  const soLimpar = process.argv.includes('--clear')
  console.log(`Seeder → ${url}`)
  await limpar()
  if (!soLimpar) await popular()
  console.log(soLimpar ? '✓ limpo' : '✓ seed concluído')
}

main().catch((e) => {
  console.error('✗', e.message)
  process.exit(1)
})
