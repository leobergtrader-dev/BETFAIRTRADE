// Paper Fill Engine — modelo de fill PESSIMISTA (A Regra de Ouro do brief):
//
//  1. Uma ordem NÃO casa só porque o preço está disponível.
//  2. Ao entrar, registra o volume à frente na fila (vol_a_frente) naquele nível.
//  3. Só casa quando o volume negociado observado (tv) naquele preço, DESDE a
//     entrada, EXCEDER o volume que estava à frente.
//  4. Comissão sobre todo ganho líquido positivo de mercado.
//
// Uma posição por (estratégia, seleção). Uma ordem pendente por vez por seleção.
// Ordem que não casa em N ticks é cancelada (o mercado se afastou).

import { logger } from '../logger.js'
import type { LadderView } from '../book/orderBook.js'
import type { Persistence } from '../supabase.js'
import type { Lado, Strategy } from './types.js'
import { plBruto, comissaoSobre, round2 } from './pnl.js'

const log = logger('paper')

interface Pendente {
  id: string
  marketId: string
  meta: LadderView
  lado: Lado
  preco: number
  stake: number
  volAFrente: number
  tradedAtEntry: number
  tipo: 'entrada' | 'saida'
  ticks: number
}

interface Posicao {
  entryOrderId: string
  lado: Lado
  preco: number
  stake: number
}

interface EstadoEstrategia {
  pendentes: Map<string, Pendente> // selKey -> ordem pendente
  posicoes: Map<string, Posicao> // selKey -> posição aberta
  realizado: number // P&L líquido realizado acumulado
}

export interface EngineConfig {
  comissao: number
  bankroll: number
  orderTtlTicks: number
}

const selKey = (v: LadderView) => `${v.marketKey}|${v.selecao}`

export class PaperEngine {
  private estados = new Map<string, EstadoEstrategia>()

  constructor(
    private db: Persistence,
    private strategies: Strategy[],
    private cfg: EngineConfig,
  ) {
    for (const s of strategies) {
      this.estados.set(s.nome, { pendentes: new Map(), posicoes: new Map(), realizado: 0 })
    }
  }

  /** Um ciclo de avaliação sobre o estado atual do ladder. */
  async tick(views: LadderView[]): Promise<void> {
    for (const strat of this.strategies) {
      const st = this.estados.get(strat.nome)!
      for (const view of views) {
        const key = selKey(view)
        const pend = st.pendentes.get(key)

        if (pend) {
          await this.resolverPendente(strat.nome, st, key, pend, view)
          continue // uma ação por seleção por tick
        }

        const pos = st.posicoes.get(key) ?? null
        const intents = strat.onTick(view, pos)
        if (!intents || !intents.length) continue
        await this.colocarOrdem(strat.nome, st, key, view, intents[0], pos)
      }
    }
  }

  /** Aplica o fill pessimista ou expira a ordem. */
  private async resolverPendente(
    estrategia: string,
    st: EstadoEstrategia,
    key: string,
    pend: Pendente,
    view: LadderView,
  ) {
    const tradedDesdeEntrada = view.tradedAt(pend.preco) - pend.tradedAtEntry
    if (tradedDesdeEntrada > pend.volAFrente) {
      // CASOU
      const agora = new Date().toISOString()
      await this.db.markOrderMatched(pend.id, agora)
      st.pendentes.delete(key)

      if (pend.tipo === 'entrada') {
        st.posicoes.set(key, { entryOrderId: pend.id, lado: pend.lado, preco: pend.preco, stake: pend.stake })
        log.info(`${estrategia} ▸ ENTRADA casada ${pend.lado} @ ${pend.preco} (${view.selecao})`)
      } else {
        const pos = st.posicoes.get(key)
        if (pos) {
          const bruto = round2(plBruto(pos.lado, pos.stake, pos.preco, pend.preco))
          const comissao = round2(comissaoSobre(bruto, this.cfg.comissao))
          const liquido = round2(bruto - comissao)
          st.realizado = round2(st.realizado + liquido)
          await this.db.insertTrade({
            market_id: pend.marketId,
            estrategia,
            entrada_order_id: pos.entryOrderId,
            saida_order_id: pend.id,
            pl_bruto: bruto,
            comissao,
            pl_liquido: liquido,
            fechada_em: agora,
          })
          st.posicoes.delete(key)
          log.info(`${estrategia} ▸ SAÍDA casada ${pend.lado} @ ${pend.preco} → P&L ${liquido} (${view.selecao})`)
        }
      }
      return
    }

    // não casou → conta ticks; expira se o mercado se afastou
    pend.ticks++
    if (pend.ticks > this.cfg.orderTtlTicks) {
      await this.db.cancelOrder(pend.id)
      st.pendentes.delete(key)
    }
  }

  private async colocarOrdem(
    estrategia: string,
    st: EstadoEstrategia,
    key: string,
    view: LadderView,
    intent: { lado: Lado; preco: number; stake: number },
    pos: Posicao | null,
  ) {
    const tipo: 'entrada' | 'saida' = pos ? 'saida' : 'entrada'
    // volume à frente na fila = tamanho disponível naquele lado/preço
    const nivel = intent.lado === 'back' ? view.bestBack : view.bestLay
    const volAFrente = nivel?.size ?? 0

    const marketId = await this.db.ensureMarket({
      evento: view.evento,
      mercado: view.mercado,
      selecao: view.selecao,
    })
    const id = await this.db.insertOrder({
      market_id: marketId,
      selecao: view.selecao,
      lado: intent.lado,
      preco: intent.preco,
      stake: intent.stake,
      vol_a_frente: volAFrente,
      estrategia,
      criada_em: new Date().toISOString(),
    })

    st.pendentes.set(key, {
      id,
      marketId,
      meta: view,
      lado: intent.lado,
      preco: intent.preco,
      stake: intent.stake,
      volAFrente,
      tradedAtEntry: view.tradedAt(intent.preco),
      tipo,
      ticks: 0,
    })
  }

  /** Snapshot de P&L por estratégia (realizado + não realizado marcado a mercado). */
  pnlSnapshot(views: LadderView[]) {
    const viewPorKey = new Map(views.map((v) => [selKey(v), v]))
    const capturado_em = new Date().toISOString()

    return this.strategies.map((strat) => {
      const st = this.estados.get(strat.nome)!
      let naoRealizado = 0
      for (const [key, pos] of st.posicoes) {
        const v = viewPorKey.get(key)
        // marca a mercado fechando no lado oposto ao preço corrente
        const precoAtual = pos.lado === 'back' ? v?.bestLay?.price : v?.bestBack?.price
        if (precoAtual == null) continue
        const bruto = plBruto(pos.lado, pos.stake, pos.preco, precoAtual)
        naoRealizado += bruto - comissaoSobre(bruto, this.cfg.comissao)
      }
      return {
        estrategia: strat.nome,
        equity: round2(this.cfg.bankroll + st.realizado + naoRealizado),
        pl_realizado: round2(st.realizado),
        pl_nao_realizado: round2(naoRealizado),
        capturado_em,
      }
    })
  }
}
