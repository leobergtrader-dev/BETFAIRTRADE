// Order book em memória: ladder por mercado/seleção, com merge de deltas na
// semântica do Exchange Stream API da Betfair.
//
// - best offers (batb/batl): entradas [level, price, size]; size 0 remove o nível.
// - traded (trd): entradas [price, size]; size = total negociado naquele preço
//   (substitui); size 0 remove.
// - tv: total matched acumulado na seleção.
//
// Fontes (mock e real) chamam os mesmos métodos → a lógica de ladder é única.

export type Lado = 'back' | 'lay'

export interface SnapshotRow {
  marketKey: string
  evento: string
  mercado: string
  selecao: string
  lado: Lado
  preco: number
  volume: number
  tv: number
}

interface SelMeta {
  marketKey: string
  evento: string
  mercado: string
  selecao: string
}

/** Visão do ladder de uma seleção, consumida por estratégias e pelo fill engine. */
export interface LadderView extends SelMeta {
  bestBack: { price: number; size: number } | null
  bestLay: { price: number; size: number } | null
  tv: number
  /** volume negociado acumulado observado naquele preço (para o fill pessimista). */
  tradedAt(price: number): number
}

class Selection {
  back = new Map<number, { price: number; size: number }>() // por nível
  lay = new Map<number, { price: number; size: number }>()
  trd = new Map<number, number>() // preço -> volume negociado
  tv = 0
  constructor(readonly meta: SelMeta) {}

  applyBestOffers(lado: Lado, entries: [number, number, number][]) {
    const m = lado === 'back' ? this.back : this.lay
    for (const [level, price, size] of entries) {
      if (size === 0) m.delete(level)
      else m.set(level, { price, size })
    }
  }

  applyTraded(entries: [number, number][]) {
    for (const [price, size] of entries) {
      if (size === 0) this.trd.delete(price)
      else this.trd.set(price, size)
    }
  }

  setTv(v: number) {
    this.tv = v
  }

  bestBack(): { price: number; size: number } | null {
    let best: { price: number; size: number } | null = null
    for (const o of this.back.values()) if (!best || o.price > best.price) best = o
    return best
  }

  bestLay(): { price: number; size: number } | null {
    let best: { price: number; size: number } | null = null
    for (const o of this.lay.values()) if (!best || o.price < best.price) best = o
    return best
  }

  tradedAt(price: number): number {
    return this.trd.get(price) ?? 0
  }

  view(): LadderView {
    return {
      ...this.meta,
      bestBack: this.bestBack(),
      bestLay: this.bestLay(),
      tv: this.tv,
      tradedAt: (p: number) => this.tradedAt(p),
    }
  }

  rows(): SnapshotRow[] {
    const out: SnapshotRow[] = []
    const emit = (lado: Lado, m: Map<number, { price: number; size: number }>) => {
      for (const { price, size } of [...m.values()].sort((a, b) => a.price - b.price)) {
        out.push({ ...this.meta, lado, preco: price, volume: size, tv: this.trd.get(price) ?? 0 })
      }
    }
    emit('back', this.back)
    emit('lay', this.lay)
    return out
  }
}

export class OrderBook {
  // chave: `${marketKey}|${selecao}`
  private sels = new Map<string, Selection>()

  private get(meta: SelMeta): Selection {
    const k = `${meta.marketKey}|${meta.selecao}`
    let s = this.sels.get(k)
    if (!s) {
      s = new Selection(meta)
      this.sels.set(k, s)
    }
    return s
  }

  bestOffers(meta: SelMeta, lado: Lado, entries: [number, number, number][]) {
    this.get(meta).applyBestOffers(lado, entries)
  }

  traded(meta: SelMeta, entries: [number, number][]) {
    this.get(meta).applyTraded(entries)
  }

  tv(meta: SelMeta, v: number) {
    this.get(meta).setTv(v)
  }

  /** Snapshot de todos os níveis conhecidos, para persistência. */
  snapshotAll(): SnapshotRow[] {
    const out: SnapshotRow[] = []
    for (const s of this.sels.values()) out.push(...s.rows())
    return out
  }

  /** Visões por seleção — entrada das estratégias e do fill engine. */
  views(): LadderView[] {
    return [...this.sels.values()].map((s) => s.view())
  }

  get size() {
    return this.sels.size
  }
}
