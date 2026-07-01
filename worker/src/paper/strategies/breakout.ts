// breakout — rompimento de faixa. Mantém janela de mids; se o mid rompe a máxima
// recente → LAY (segue o movimento de alta da odd); se rompe a mínima → BACK.
// Sai quando volta para a média da janela.

import type { LadderView } from '../../book/orderBook.js'
import type { OrderIntent, Position, Strategy } from '../types.js'

export class Breakout implements Strategy {
  nome = 'breakout'
  private janelas = new Map<string, number[]>()

  constructor(
    private stake = 10,
    private W = 20,
    private eps = 0.0005,
  ) {}

  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null {
    if (!view.bestBack || !view.bestLay) return null
    const mid = (view.bestBack.price + view.bestLay.price) / 2
    const key = `${view.marketKey}|${view.selecao}`
    const jan = this.janelas.get(key) ?? []

    // usa a janela ANTERIOR (sem o tick atual) para detectar rompimento
    const cheia = jan.length >= this.W
    const high = cheia ? Math.max(...jan) : Infinity
    const low = cheia ? Math.min(...jan) : -Infinity
    const mean = cheia ? jan.reduce((s, v) => s + v, 0) / jan.length : mid

    jan.push(mid)
    if (jan.length > this.W) jan.shift()
    this.janelas.set(key, jan)
    if (!cheia) return null

    if (!posicao) {
      if (mid > high * (1 + this.eps)) return [{ lado: 'lay', preco: view.bestLay.price, stake: this.stake }]
      if (mid < low * (1 - this.eps)) return [{ lado: 'back', preco: view.bestBack.price, stake: this.stake }]
      return null
    }
    if (posicao.lado === 'lay' && mid <= mean) return [{ lado: 'back', preco: view.bestBack.price, stake: posicao.stake }]
    if (posicao.lado === 'back' && mid >= mean) return [{ lado: 'lay', preco: view.bestLay.price, stake: posicao.stake }]
    return null
  }
}
