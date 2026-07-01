import { useMemo } from 'react'
import { useRealtimeTable } from './hooks/useRealtimeTable'
import { useTableOnce } from './hooks/useTableOnce'
import { usePoll } from './hooks/usePoll'
import type { LadderSnap, Market, PaperOrder, PaperTrade, PnlSnap } from './lib/types'
import { derivarPosicoesAbertas } from './lib/positions'
import { statsPorEstrategia } from './lib/stats'
import { decidirEdgeMulti } from './lib/edge'
import { precosAoVivo } from './lib/ladder'
import { supabaseConfigured } from './lib/supabase'
import { Header } from './components/Header'
import { Panel } from './components/Panel'
import { EquityCurve } from './components/EquityCurve'
import { OpenPositions } from './components/OpenPositions'
import { FillLog } from './components/FillLog'
import { StrategyStats } from './components/StrategyStats'
import { LivePrices } from './components/LivePrices'
import { EdgeRanking } from './components/EdgeRanking'

function latestPorEstrategia(snaps: PnlSnap[]): PnlSnap[] {
  const m = new Map<string, PnlSnap>()
  for (const s of snaps) {
    const cur = m.get(s.estrategia)
    if (!cur || new Date(s.capturado_em) > new Date(cur.capturado_em)) m.set(s.estrategia, s)
  }
  return [...m.values()]
}

export function App() {
  const { rows: pnlSnaps, conn } = useRealtimeTable<PnlSnap>('pnl_snaps', {
    orderBy: 'capturado_em',
    ascending: true,
    limit: 2000,
  })
  const { rows: orders } = useRealtimeTable<PaperOrder>('paper_orders', { orderBy: 'criada_em' })
  const { rows: trades } = useRealtimeTable<PaperTrade>('paper_trades', { orderBy: 'fechada_em' })
  const markets = useTableOnce<Market>('markets')
  const ladder = usePoll<LadderSnap>('ladder_snaps', { orderBy: 'capturado_em', limit: 600, everyMs: 2000 })

  const posicoes = useMemo(
    () => derivarPosicoesAbertas(orders, trades, ladder, markets),
    [orders, trades, ladder, markets],
  )
  const stats = useMemo(() => statsPorEstrategia(trades), [trades])
  const edge = useMemo(() => decidirEdgeMulti(stats), [stats])
  const precos = useMemo(() => precosAoVivo(ladder), [ladder])
  const eventoPorMercado = useMemo(() => new Map(markets.map((m) => [m.id, m.evento])), [markets])

  const { equity, plRealizado } = useMemo(() => {
    const latest = latestPorEstrategia(pnlSnaps)
    return {
      equity: latest.reduce((s, p) => s + p.equity, 0),
      plRealizado: latest.reduce((s, p) => s + p.pl_realizado, 0),
    }
  }, [pnlSnaps])

  const plNaoRealizado = useMemo(() => posicoes.reduce((s, p) => s + p.plNaoRealizado, 0), [posicoes])

  return (
    <div className="mx-auto flex min-h-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <Header equity={equity} plRealizado={plRealizado} plNaoRealizado={plNaoRealizado} conn={conn} />

      {!supabaseConfigured && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          Credenciais do Supabase ausentes. Copie <code className="font-mono">cockpit/.env.example</code> para{' '}
          <code className="font-mono">.env.local</code>, preencha e reinicie o <code className="font-mono">npm run dev</code>.
        </div>
      )}

      <Panel title="Preço ao vivo · stream (Fase 1)">
        <LivePrices precos={precos} eventoPorMercado={eventoPorMercado} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Curva de equity (P&L acumulado fictício)" className="lg:col-span-2">
          <EquityCurve snaps={pnlSnaps} />
        </Panel>
        <Panel title="Log de fills simulados">
          <FillLog orders={orders} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Posições abertas · mark-to-market" className="lg:col-span-2">
          <OpenPositions posicoes={posicoes} />
        </Panel>
        <Panel title="Stats por estratégia">
          <StrategyStats stats={stats} />
        </Panel>
      </div>

      <Panel title="Decisão de edge (Fase 3) · todas as estratégias vs baseline">
        <EdgeRanking multi={edge} />
      </Panel>

      <footer className="px-1 pb-2 text-center text-[11px] text-[var(--color-muted)]">
        Paper trading — sem dinheiro real. Especulação, não arbitragem. O bot é ferramenta de teste de hipótese.
      </footer>
    </div>
  )
}
