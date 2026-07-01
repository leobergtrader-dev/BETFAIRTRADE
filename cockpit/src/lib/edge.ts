import type { EstrategiaStats } from './stats'

// Fase 3 — decisão de edge HONESTA.
// Regra do brief: só segue para dinheiro real se a v1 bate a baseline_nula com
// FOLGA depois de comissão. E se a baseline_nula (aleatória) dá lucro, o fill
// engine está fantasioso — nesse caso o veredito é FILL_SUSPEITO, não "segue".

export const EDGE_MIN_TRADES = 30
export const EDGE_MIN_SHARPE = 0.1

export type Veredito = 'SEGUE' | 'NAO_SEGUE' | 'INSUFICIENTE' | 'FILL_SUSPEITO'

export interface EdgeDecisao {
  veredito: Veredito
  titulo: string
  motivos: string[]
  baseline: EstrategiaStats | null
  v1: EstrategiaStats | null
  edgePorTrade: number | null // v1.plMedio - baseline.plMedio
}

export function decidirEdge(stats: EstrategiaStats[]): EdgeDecisao {
  const baseline = stats.find((s) => s.estrategia === 'baseline_nula') ?? null
  const v1 = stats.find((s) => s.estrategia === 'v1') ?? null

  if (!baseline || !v1) {
    return {
      veredito: 'INSUFICIENTE',
      titulo: 'Dados insuficientes',
      motivos: ['Faltam trades de baseline_nula e/ou v1.'],
      baseline,
      v1,
      edgePorTrade: null,
    }
  }

  const edgePorTrade = v1.plMedio - baseline.plMedio

  if (baseline.trades < EDGE_MIN_TRADES || v1.trades < EDGE_MIN_TRADES) {
    return {
      veredito: 'INSUFICIENTE',
      titulo: 'Amostra pequena',
      motivos: [
        `Mínimo de ${EDGE_MIN_TRADES} trades por estratégia (baseline: ${baseline.trades}, v1: ${v1.trades}).`,
        'Rode por mais tempo antes de decidir.',
      ],
      baseline,
      v1,
      edgePorTrade,
    }
  }

  // baseline aleatória NÃO deveria lucrar após comissão.
  if (baseline.plMedio > 0 && baseline.sharpe > EDGE_MIN_SHARPE) {
    return {
      veredito: 'FILL_SUSPEITO',
      titulo: 'Fill engine suspeito',
      motivos: [
        `A baseline_nula (aleatória) está lucrando: P&L médio ${baseline.plMedio.toFixed(2)}, Sharpe ${baseline.sharpe.toFixed(2)}.`,
        'Entradas aleatórias não deveriam ter edge após comissão — conserte o modelo de fill antes de confiar na v1.',
      ],
      baseline,
      v1,
      edgePorTrade,
    }
  }

  const criterios = [
    { ok: v1.plLiquido > 0, txt: `v1 lucrativa (P&L líq. ${v1.plLiquido.toFixed(2)})` },
    { ok: edgePorTrade > 0, txt: `v1 supera a baseline por trade (edge ${edgePorTrade.toFixed(3)})` },
    { ok: v1.sharpe > baseline.sharpe, txt: `Sharpe v1 (${v1.sharpe.toFixed(2)}) > baseline (${baseline.sharpe.toFixed(2)})` },
    { ok: v1.sharpe > EDGE_MIN_SHARPE, txt: `Sharpe v1 acima do mínimo (${EDGE_MIN_SHARPE})` },
  ]
  const todos = criterios.every((c) => c.ok)

  return {
    veredito: todos ? 'SEGUE' : 'NAO_SEGUE',
    titulo: todos ? 'v1 mostra edge sobre a baseline' : 'v1 ainda não bate a baseline com folga',
    motivos: criterios.map((c) => `${c.ok ? '✓' : '✗'} ${c.txt}`),
    baseline,
    v1,
    edgePorTrade,
  }
}
