// zscore — reversão à média por z-score (versão mais rigorosa da v1). Mantém
// média e variância exponenciais do mid; entra quando |z| passa de k e sai
// quando volta para perto da média.
//
//   z > +k  → odd acima da média → BACK (espera cair)
//   z < -k  → odd abaixo da média → LAY (espera subir)

import type { LadderView } from '../../book/orderBook.js'
import type { OrderIntent, Position, Strategy } from '../types.js'

interface Estado {
  mean: number
  varr: number
  n: number
}

export class ZScoreReversao implements Strategy {
  nome = 'zscore'
  private alpha: number

  private estados = new Map<string, Estado>()

  constructor(
    private stake = 10,
    janela = 20,
    private k = 1.5,
    private exitK = 0.3,
  ) {
    this.alpha = 2 / (janela + 1)
  }

  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null {
    if (!view.bestBack || !view.bestLay) return null
    const mid = (view.bestBack.price + view.bestLay.price) / 2
    const key = `${view.marketKey}|${view.selecao}`
    const st = this.estados.get(key) ?? { mean: mid, varr: 0, n: 0 }

    const dev = mid - st.mean
    st.mean += this.alpha * dev
    st.varr = (1 - this.alpha) * (st.varr + this.alpha * dev * dev) // variância exponencial
    st.n++
    this.estados.set(key, st)

    const std = Math.sqrt(st.varr)
    if (st.n < 20 || std <= 1e-6) return null
    const z = (mid - st.mean) / std

    if (!posicao) {
      if (z > this.k) return [{ lado: 'back', preco: view.bestBack.price, stake: this.stake }]
      if (z < -this.k) return [{ lado: 'lay', preco: view.bestLay.price, stake: this.stake }]
      return null
    }
    if (posicao.lado === 'back' && z <= this.exitK) return [{ lado: 'lay', preco: view.bestLay.price, stake: posicao.stake }]
    if (posicao.lado === 'lay' && z >= -this.exitK) return [{ lado: 'back', preco: view.bestBack.price, stake: posicao.stake }]
    return null
  }
}
