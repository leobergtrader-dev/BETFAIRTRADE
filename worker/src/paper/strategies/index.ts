import type { Strategy } from '../types.js'
import { BaselineNula } from './baselineNula.js'
import { V1ReversaoMedia } from './v1.js'

/** Cria as estratégias habilitadas a partir dos nomes (env PAPER_STRATEGIES). */
export function criarEstrategias(nomes: string[], stake: number): Strategy[] {
  return nomes.map((nome) => {
    switch (nome) {
      case 'baseline_nula':
        return new BaselineNula(stake)
      case 'v1':
        return new V1ReversaoMedia(stake)
      default:
        throw new Error(`Estratégia desconhecida: ${nome}`)
    }
  })
}
