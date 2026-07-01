import type { EstrategiaStats } from './stats'

// Fase 3 — decisão de edge HONESTA.
// Regra do brief: só segue para dinheiro real se a v1 bate a baseline_nula com
// FOLGA depois de comissão. E se a baseline_nula (aleatória) dá lucro, o fill
// engine está fantasioso — nesse caso o veredito é FILL_SUSPEITO, não "segue".

export const EDGE_MIN_TRADES = 30
export const EDGE_MIN_SHARPE = 0.1

export type Veredito = 'SEGUE' | 'NAO_SEGUE' | 'INSUFICIENTE' | 'FILL_SUSPEITO'

// ---- Avaliação de MÚLTIPLAS estratégias vs baseline ----

export interface EstrategiaVeredito {
  stats: EstrategiaStats
  veredito: Veredito
  edgePorTrade: number
  criterios: { ok: boolean; txt: string }[]
}

export interface EdgeMulti {
  baseline: EstrategiaStats | null
  fillSuspeito: boolean // baseline aleatória lucrando = fill fantasioso
  itens: EstrategiaVeredito[] // ordenado por P&L líquido desc
}

export function decidirEdgeMulti(stats: EstrategiaStats[]): EdgeMulti {
  const baseline = stats.find((s) => s.estrategia === 'baseline_nula') ?? null
  const fillSuspeito =
    !!baseline && baseline.trades >= EDGE_MIN_TRADES && baseline.plMedio > 0 && baseline.sharpe > EDGE_MIN_SHARPE

  const itens: EstrategiaVeredito[] = stats
    .filter((s) => s.estrategia !== 'baseline_nula')
    .map((s) => {
      const edgePorTrade = baseline ? s.plMedio - baseline.plMedio : s.plMedio
      if (!baseline || baseline.trades < EDGE_MIN_TRADES || s.trades < EDGE_MIN_TRADES) {
        return {
          stats: s,
          veredito: 'INSUFICIENTE' as Veredito,
          edgePorTrade,
          criterios: [{ ok: false, txt: `amostra < ${EDGE_MIN_TRADES} trades` }],
        }
      }
      const criterios = [
        { ok: s.plLiquido > 0, txt: 'P&L líquido positivo' },
        { ok: edgePorTrade > 0, txt: 'supera baseline por trade' },
        { ok: s.sharpe > baseline.sharpe, txt: 'Sharpe > baseline' },
        { ok: s.sharpe > EDGE_MIN_SHARPE, txt: `Sharpe > ${EDGE_MIN_SHARPE}` },
      ]
      const todos = criterios.every((c) => c.ok)
      return {
        stats: s,
        veredito: (fillSuspeito ? 'FILL_SUSPEITO' : todos ? 'SEGUE' : 'NAO_SEGUE') as Veredito,
        edgePorTrade,
        criterios,
      }
    })
    .sort((a, b) => b.stats.plLiquido - a.stats.plLiquido)

  return { baseline, fillSuspeito, itens }
}
