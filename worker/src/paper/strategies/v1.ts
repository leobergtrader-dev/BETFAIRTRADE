// v1 — reversão à média do drift de odd (pré-jogo, simples e mensurável).
// Mantém uma EMA do mid por seleção. Se o mid se afasta o suficiente da média,
// entra apostando na volta; sai quando reverte à média.
//
// De propósito simples: o objetivo da fase é o harness, não bater o mercado.

import type { LadderView } from '../../book/orderBook.js'
import type { OrderIntent, Position, Strategy } from '../types.js'

interface Estado {
  ema: number
  n: number
}

export class V1ReversaoMedia implements Strategy {
  nome = 'v1'
  private alpha: number
  private estados = new Map<string, Estado>()

  constructor(
    private stake = 10,
    janela = 20,
    private threshold = 0.004, // 0,4% de desvio para acionar
    private warmup = 15,
  ) {
    this.alpha = 2 / (janela + 1)
  }

  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null {
    if (!view.bestBack || !view.bestLay) return null
    const mid = (view.bestBack.price + view.bestLay.price) / 2

    const key = `${view.marketKey}|${view.selecao}`
    const st = this.estados.get(key) ?? { ema: mid, n: 0 }
    st.ema = st.n === 0 ? mid : st.ema + this.alpha * (mid - st.ema)
    st.n++
    this.estados.set(key, st)
    if (st.n < this.warmup) return null

    if (!posicao) {
      if (mid > st.ema * (1 + this.threshold)) {
        // odd acima da média → espera cair → BACK (lucra quando odd cai)
        return [{ lado: 'back', preco: view.bestBack.price, stake: this.stake }]
      }
      if (mid < st.ema * (1 - this.threshold)) {
        // odd abaixo da média → espera subir → LAY (lucra quando odd sobe)
        return [{ lado: 'lay', preco: view.bestLay.price, stake: this.stake }]
      }
      return null
    }

    // com posição: fecha quando reverteu à média
    if (posicao.lado === 'back' && mid <= st.ema) {
      return [{ lado: 'lay', preco: view.bestLay.price, stake: posicao.stake }]
    }
    if (posicao.lado === 'lay' && mid >= st.ema) {
      return [{ lado: 'back', preco: view.bestBack.price, stake: posicao.stake }]
    }
    return null
  }
}
