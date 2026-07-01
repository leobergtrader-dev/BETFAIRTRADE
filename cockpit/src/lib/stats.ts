import type { PaperTrade } from './types'

export interface EstrategiaStats {
  estrategia: string
  trades: number
  wins: number
  winRate: number
  plLiquido: number
  plMedio: number
  drawdownMax: number
  sharpe: number
  profitFactor: number // soma dos ganhos / |soma das perdas|
}

/** Agrupa paper_trades por estratégia e calcula métricas da Fase 3. */
export function statsPorEstrategia(trades: PaperTrade[]): EstrategiaStats[] {
  const grupos = new Map<string, PaperTrade[]>()
  for (const t of trades) {
    const arr = grupos.get(t.estrategia) ?? []
    arr.push(t)
    grupos.set(t.estrategia, arr)
  }

  const out: EstrategiaStats[] = []
  for (const [estrategia, ts] of grupos) {
    const ordenadas = [...ts].sort(
      (a, b) => new Date(a.fechada_em).getTime() - new Date(b.fechada_em).getTime(),
    )
    const pls = ordenadas.map((t) => t.pl_liquido)
    const trades = pls.length
    const wins = pls.filter((p) => p > 0).length
    const plLiquido = pls.reduce((s, p) => s + p, 0)
    const plMedio = trades ? plLiquido / trades : 0

    // Drawdown máximo sobre a curva acumulada.
    let acum = 0
    let pico = 0
    let drawdownMax = 0
    for (const p of pls) {
      acum += p
      pico = Math.max(pico, acum)
      drawdownMax = Math.min(drawdownMax, acum - pico)
    }

    // Sharpe simples (por trade, sem anualizar): média / desvio-padrão.
    const media = plMedio
    const variancia = trades ? pls.reduce((s, p) => s + (p - media) ** 2, 0) / trades : 0
    const desvio = Math.sqrt(variancia)
    const sharpe = desvio > 0 ? media / desvio : 0

    const ganhos = pls.filter((p) => p > 0).reduce((s, p) => s + p, 0)
    const perdas = Math.abs(pls.filter((p) => p < 0).reduce((s, p) => s + p, 0))
    const profitFactor = perdas > 0 ? ganhos / perdas : ganhos > 0 ? Infinity : 0

    out.push({
      estrategia,
      trades,
      wins,
      winRate: trades ? wins / trades : 0,
      plLiquido,
      plMedio,
      drawdownMax,
      sharpe,
      profitFactor,
    })
  }

  return out.sort((a, b) => b.plLiquido - a.plLiquido)
}
