import type { LadderSnap, Market, PaperOrder, PaperTrade } from './types'
import { markToMarket } from './pnl'
import { COMISSAO_RATE } from './config'

export interface OpenPosition {
  order: PaperOrder
  evento: string
  precoAtual: number | null
  plNaoRealizado: number
}

/**
 * Posição aberta = ordem 'casada' que ainda não virou paper_trade (nem como
 * entrada nem como saída). Marca a mercado pelo último preço observado no
 * ladder daquela seleção.
 */
export function derivarPosicoesAbertas(
  orders: PaperOrder[],
  trades: PaperTrade[],
  ladder: LadderSnap[],
  markets: Market[],
): OpenPosition[] {
  const fechadas = new Set<string>()
  for (const t of trades) {
    if (t.entrada_order_id) fechadas.add(t.entrada_order_id)
    if (t.saida_order_id) fechadas.add(t.saida_order_id)
  }

  const eventoPorMercado = new Map(markets.map((m) => [m.id, m.evento]))

  // Último preço por (market_id|selecao).
  const ultimoPreco = new Map<string, { preco: number; t: number }>()
  for (const l of ladder) {
    const k = `${l.market_id}|${l.selecao}`
    const t = new Date(l.capturado_em).getTime()
    const cur = ultimoPreco.get(k)
    if (!cur || t > cur.t) ultimoPreco.set(k, { preco: l.preco, t })
  }

  return orders
    .filter((o) => o.status === 'casada' && !fechadas.has(o.id))
    .map((order) => {
      const precoAtual = ultimoPreco.get(`${order.market_id}|${order.selecao}`)?.preco ?? null
      const plNaoRealizado =
        precoAtual != null ? markToMarket(order.lado, order.stake, order.preco, precoAtual, COMISSAO_RATE) : 0
      return {
        order,
        evento: eventoPorMercado.get(order.market_id) ?? '—',
        precoAtual,
        plNaoRealizado,
      }
    })
    .sort((a, b) => new Date(b.order.casada_em ?? 0).getTime() - new Date(a.order.casada_em ?? 0).getTime())
}
