import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { logger } from './logger.js'
import type { SnapshotRow } from './book/orderBook.js'

const log = logger('supabase')

export class Persistence {
  private db: SupabaseClient
  // cache: `${evento}|${mercado}|${selecao}` -> markets.id (uuid)
  private marketIds = new Map<string, string>()

  constructor(url: string, serviceKey: string) {
    this.db = createClient(url, serviceKey, { auth: { persistSession: false } })
  }

  /** Garante uma linha em markets e devolve seu uuid (dedupe por evento+mercado+selecao). */
  async ensureMarket(m: {
    evento: string
    mercado: string
    selecao: string
    inicio_em?: string | null
    status?: string
  }): Promise<string> {
    const key = `${m.evento}|${m.mercado}|${m.selecao}`
    const cached = this.marketIds.get(key)
    if (cached) return cached

    const { data: existente, error: e1 } = await this.db
      .from('markets')
      .select('id')
      .eq('evento', m.evento)
      .eq('mercado', m.mercado)
      .eq('selecao', m.selecao)
      .limit(1)
      .maybeSingle()
    if (e1) throw new Error(`ensureMarket select: ${e1.message}`)
    if (existente?.id) {
      this.marketIds.set(key, existente.id)
      return existente.id
    }

    const { data: novo, error: e2 } = await this.db
      .from('markets')
      .insert({
        evento: m.evento,
        mercado: m.mercado,
        selecao: m.selecao,
        inicio_em: m.inicio_em ?? null,
        status: m.status ?? 'aberto',
      })
      .select('id')
      .single()
    if (e2) throw new Error(`ensureMarket insert: ${e2.message}`)
    this.marketIds.set(key, novo.id)
    log.info(`markets +1 → ${m.evento} / ${m.selecao}`)
    return novo.id
  }

  /** Insere um lote de snapshots do ladder, resolvendo o market_id de cada linha. */
  async writeSnapshots(rows: SnapshotRow[], capturadoEm: string): Promise<number> {
    if (!rows.length) return 0
    const payload = []
    for (const r of rows) {
      const market_id = await this.ensureMarket({ evento: r.evento, mercado: r.mercado, selecao: r.selecao })
      payload.push({
        market_id,
        selecao: r.selecao,
        lado: r.lado,
        preco: r.preco,
        volume: r.volume,
        tv: r.tv,
        capturado_em: capturadoEm,
      })
    }
    const { error } = await this.db.from('ladder_snaps').insert(payload)
    if (error) throw new Error(`writeSnapshots: ${error.message}`)
    return payload.length
  }

  async setMarketStatus(evento: string, mercado: string, selecao: string, status: string) {
    const id = this.marketIds.get(`${evento}|${mercado}|${selecao}`)
    if (!id) return
    await this.db.from('markets').update({ status }).eq('id', id)
  }

  // ---- Paper trading (Fase 2) ----

  async insertOrder(row: {
    market_id: string
    selecao: string
    lado: 'back' | 'lay'
    preco: number
    stake: number
    vol_a_frente: number
    estrategia: string
    criada_em: string
  }): Promise<string> {
    const { data, error } = await this.db
      .from('paper_orders')
      .insert({ ...row, status: 'pendente' })
      .select('id')
      .single()
    if (error) throw new Error(`insertOrder: ${error.message}`)
    return data.id
  }

  async markOrderMatched(id: string, casadaEm: string) {
    const { error } = await this.db
      .from('paper_orders')
      .update({ status: 'casada', casada_em: casadaEm })
      .eq('id', id)
    if (error) throw new Error(`markOrderMatched: ${error.message}`)
  }

  async cancelOrder(id: string) {
    const { error } = await this.db.from('paper_orders').update({ status: 'cancelada' }).eq('id', id)
    if (error) throw new Error(`cancelOrder: ${error.message}`)
  }

  async insertTrade(row: {
    market_id: string
    estrategia: string
    entrada_order_id: string
    saida_order_id: string
    pl_bruto: number
    comissao: number
    pl_liquido: number
    fechada_em: string
  }) {
    const { error } = await this.db.from('paper_trades').insert(row)
    if (error) throw new Error(`insertTrade: ${error.message}`)
  }

  async insertPnlSnaps(
    rows: {
      estrategia: string
      equity: number
      pl_realizado: number
      pl_nao_realizado: number
      capturado_em: string
    }[],
  ) {
    if (!rows.length) return
    const { error } = await this.db.from('pnl_snaps').insert(rows)
    if (error) throw new Error(`insertPnlSnaps: ${error.message}`)
  }
}
