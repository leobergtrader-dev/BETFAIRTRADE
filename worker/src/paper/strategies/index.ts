import type { Strategy } from '../types.js'
import { BaselineNula } from './baselineNula.js'
import { V1ReversaoMedia } from './v1.js'
import { Momentum } from './momentum.js'
import { Breakout } from './breakout.js'
import { ZScoreReversao } from './zscore.js'
import { SpreadScalp } from './spreadScalp.js'

/** Fábrica de estratégia por nome. */
const FABRICA: Record<string, (stake: number) => Strategy> = {
  baseline_nula: (s) => new BaselineNula(s),
  v1: (s) => new V1ReversaoMedia(s),
  momentum: (s) => new Momentum(s),
  breakout: (s) => new Breakout(s),
  zscore: (s) => new ZScoreReversao(s),
  spread_scalp: (s) => new SpreadScalp(s),
}

export const ESTRATEGIAS_DISPONIVEIS = Object.keys(FABRICA)

/** Cria as estratégias habilitadas a partir dos nomes (env PAPER_STRATEGIES). */
export function criarEstrategias(nomes: string[], stake: number): Strategy[] {
  return nomes.map((nome) => {
    const criar = FABRICA[nome]
    if (!criar) throw new Error(`Estratégia desconhecida: ${nome} (disponíveis: ${ESTRATEGIAS_DISPONIVEIS.join(', ')})`)
    return criar(stake)
  })
}
