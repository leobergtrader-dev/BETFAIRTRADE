// spread_scalp — scalp de 1 tick. Quando o spread está largo, entra BACK no
// melhor back e tenta sair LAY um tick abaixo (lucro na queda). Corta a perda se
// a odd sobe demais. Tende a sofrer com a comissão — mais um quase-controle.

import type { LadderView } from '../../book/orderBook.js'
import type { OrderIntent, Position, Strategy } from '../types.js'

const TICK = 0.02

export class SpreadScalp implements Strategy {
  nome = 'spread_scalp'

  constructor(
    private stake = 10,
    private minSpreadTicks = 1,
    private alvoTicks = 1,
    private stopTicks = 2,
  ) {}

  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null {
    if (!view.bestBack || !view.bestLay) return null
    const spread = view.bestLay.price - view.bestBack.price

    if (!posicao) {
      if (spread >= this.minSpreadTicks * TICK) {
        return [{ lado: 'back', preco: view.bestBack.price, stake: this.stake }]
      }
      return null
    }
    // posição back: alvo (odd caiu) ou stop (odd subiu)
    if (posicao.lado === 'back') {
      const alvo = view.bestLay.price <= posicao.preco - this.alvoTicks * TICK
      const stop = view.bestLay.price >= posicao.preco + this.stopTicks * TICK
      if (alvo || stop) return [{ lado: 'lay', preco: view.bestLay.price, stake: posicao.stake }]
    }
    return null
  }
}
