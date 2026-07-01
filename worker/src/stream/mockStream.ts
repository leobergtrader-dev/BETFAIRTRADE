// Stream sintético: simula best offers (back/lay) e volume negociado se
// movendo, empurrando para o MESMO OrderBook do caminho real. Permite validar
// todo o encanamento da Fase 1 sem app key nem endpoints .bet.br.

import { logger } from '../logger.js'
import type { OrderBook } from '../book/orderBook.js'
import type { StreamSource } from './source.js'

const log = logger('mock-stream')

interface Sel {
  evento: string
  mercado: string
  selecao: string
  preco: number // best back atual
  tv: number
  tradedPorPreco: Map<number, number> // preço -> volume negociado ACUMULADO
}

const TICK = 0.02
const round2 = (n: number) => Math.round(n * 100) / 100

export class MockStream implements StreamSource {
  private timer: NodeJS.Timeout | null = null
  private sels: Sel[]

  constructor(
    private book: OrderBook,
    private levels = 3,
    private tickMs = 500,
  ) {
    const fixtures: [string, string, string[]][] = [
      ['Brasil x Argentina', 'Match Odds', ['Brasil', 'Argentina']],
      ['Palmeiras x Flamengo', 'Match Odds', ['Palmeiras', 'Flamengo']],
      ['Real Madrid x Barcelona', 'Match Odds', ['Real Madrid', 'Barcelona']],
    ]
    this.sels = fixtures.flatMap(([evento, mercado, selecoes]) =>
      selecoes.map((selecao) => ({
        evento,
        mercado,
        selecao,
        preco: round2(1.6 + Math.random() * 2.4),
        tv: Math.floor(1000 + Math.random() * 20000),
        tradedPorPreco: new Map(),
      })),
    )
  }

  async start(): Promise<void> {
    log.info(`mock ligado — ${this.sels.length} seleções, tick ${this.tickMs}ms`)
    this.timer = setInterval(() => this.tick(), this.tickMs)
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  private tick() {
    for (const s of this.sels) {
      // random walk do preço (viés a ficar parado)
      const passo = [-1, 0, 0, 0, 1][Math.floor(Math.random() * 5)]
      s.preco = round2(Math.min(6, Math.max(1.2, s.preco + passo * TICK)))

      const marketKey = `${s.evento}::${s.mercado}`
      const meta = { marketKey, evento: s.evento, mercado: s.mercado, selecao: s.selecao }

      // best back: níveis decrescentes a partir do melhor preço
      const batb: [number, number, number][] = []
      const batl: [number, number, number][] = []
      for (let i = 0; i < this.levels; i++) {
        batb.push([i, round2(s.preco - i * TICK), round2(20 + Math.random() * 480)])
        batl.push([i, round2(s.preco + TICK + i * TICK), round2(20 + Math.random() * 480)])
      }
      this.book.bestOffers(meta, 'back', batb)
      this.book.bestOffers(meta, 'lay', batl)

      // volume negociado cresce (ACUMULADO) nos DOIS lados do touch — como num
      // mercado real, onde há fluxo negociado tanto no melhor back quanto no
      // melhor lay. Sem isto, ordens do lado oposto (saídas) nunca casariam.
      const pBack = round2(s.preco)
      const pLay = round2(s.preco + TICK)
      const trades: [number, number][] = []
      for (const p of [pBack, pLay]) {
        const inc = round2(50 + Math.random() * 450)
        const cum = round2((s.tradedPorPreco.get(p) ?? 0) + inc)
        s.tradedPorPreco.set(p, cum)
        s.tv += inc
        trades.push([p, cum])
      }
      this.book.traded(meta, trades)
      this.book.tv(meta, round2(s.tv))
    }
  }
}
