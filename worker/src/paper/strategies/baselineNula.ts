// baseline_nula — entradas ALEATÓRIAS. Controle de sanidade do fill engine.
// Se isto der lucro no paper (após comissão), o modelo de fill está fantasioso.

import type { LadderView } from '../../book/orderBook.js'
import type { OrderIntent, Position, Strategy } from '../types.js'

export class BaselineNula implements Strategy {
  nome = 'baseline_nula'

  constructor(
    private stake = 10,
    private pEntrada = 0.05, // prob. de abrir por tick quando sem posição
    private pSaida = 0.04, // prob. de fechar por tick quando com posição
  ) {}

  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null {
    if (!posicao) {
      if (Math.random() >= this.pEntrada) return null
      const back = Math.random() < 0.5
      const nivel = back ? view.bestBack : view.bestLay
      if (!nivel) return null
      return [{ lado: back ? 'back' : 'lay', preco: nivel.price, stake: this.stake }]
    }
    // com posição: fecha aleatoriamente com o lado oposto ao preço corrente
    if (Math.random() >= this.pSaida) return null
    const fecharBack = posicao.lado === 'lay' // sai de um lay comprando (back)
    const nivel = fecharBack ? view.bestBack : view.bestLay
    if (!nivel) return null
    return [{ lado: fecharBack ? 'back' : 'lay', preco: nivel.price, stake: posicao.stake }]
  }
}
