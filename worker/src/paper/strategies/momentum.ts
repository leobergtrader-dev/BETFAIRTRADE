// momentum — cruzamento de EMAs (rápida vs lenta). Segue a tendência do drift:
// se a odd está caindo (EMA rápida abaixo da lenta) → BACK (lucra na queda);
// se está subindo → LAY. Sai quando o cruzamento inverte.

import type { LadderView } from '../../book/orderBook.js'
import type { OrderIntent, Position, Strategy } from '../types.js'

interface Estado {
  emaFast: number
  emaSlow: number
  n: number
}

export class Momentum implements Strategy {
  nome = 'momentum'
  private aFast: number
  private aSlow: number
  private estados = new Map<string, Estado>()

  constructor(
    private stake = 10,
    fast = 5,
    private slow = 20,
    private threshold = 0.001,
  ) {
    this.aFast = 2 / (fast + 1)
    this.aSlow = 2 / (this.slow + 1)
  }

  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null {
    if (!view.bestBack || !view.bestLay) return null
    const mid = (view.bestBack.price + view.bestLay.price) / 2
    const key = `${view.marketKey}|${view.selecao}`
    const st = this.estados.get(key) ?? { emaFast: mid, emaSlow: mid, n: 0 }
    st.emaFast = st.n === 0 ? mid : st.emaFast + this.aFast * (mid - st.emaFast)
    st.emaSlow = st.n === 0 ? mid : st.emaSlow + this.aSlow * (mid - st.emaSlow)
    st.n++
    this.estados.set(key, st)
    if (st.n < this.slow) return null

    if (!posicao) {
      if (st.emaFast < st.emaSlow * (1 - this.threshold)) {
        return [{ lado: 'back', preco: view.bestBack.price, stake: this.stake }]
      }
      if (st.emaFast > st.emaSlow * (1 + this.threshold)) {
        return [{ lado: 'lay', preco: view.bestLay.price, stake: this.stake }]
      }
      return null
    }
    // saída no flip do cruzamento
    if (posicao.lado === 'back' && st.emaFast >= st.emaSlow) {
      return [{ lado: 'lay', preco: view.bestLay.price, stake: posicao.stake }]
    }
    if (posicao.lado === 'lay' && st.emaFast <= st.emaSlow) {
      return [{ lado: 'back', preco: view.bestBack.price, stake: posicao.stake }]
    }
    return null
  }
}
