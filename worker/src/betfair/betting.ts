// Fase 4 — cliente da Betting API (placement). NÃO é chamado no paper.
// Escrito para quando a Fase 3 provar edge; a colocação real fica atrás da
// trava REAL_TRADING (ver RealExecutor). ⚠️ Host pode diferir no .bet.br.

import { logger } from '../logger.js'
import type { OrdemReal, ResultadoColocacao } from '../exec/executor.js'

const log = logger('betfair-betting')

interface BettingConfig {
  appKey: string
  sessionToken: string
  apiHost: string // ex.: api.betfair.com
}

export class BettingApi {
  constructor(private cfg: BettingConfig) {}

  private async rpc<T>(metodo: string, params: unknown): Promise<T> {
    const url = `https://${this.cfg.apiHost}/exchange/betting/rest/v1.0/${metodo}/`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'X-Application': this.cfg.appKey,
        'X-Authentication': this.cfg.sessionToken,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(params),
    })
    if (!res.ok) throw new Error(`${metodo} HTTP ${res.status}`)
    return (await res.json()) as T
  }

  async placeOrders(o: OrdemReal): Promise<ResultadoColocacao> {
    log.warn(`placeOrders REAL solicitado — market ${o.marketId} sel ${o.selectionId}`)
    const resp = await this.rpc<{
      status: string
      instructionReports: { status: string; betId?: string; sizeMatched?: number }[]
    }>('placeOrders', {
      marketId: o.marketId,
      instructions: [
        {
          selectionId: o.selectionId,
          side: o.lado.toUpperCase(),
          orderType: 'LIMIT',
          limitOrder: { size: o.stake, price: o.preco, persistenceType: 'LAPSE' },
        },
      ],
      customerRef: o.ref,
    })
    const rep = resp.instructionReports?.[0]
    return {
      orderId: rep?.betId ?? '',
      status: resp.status === 'SUCCESS' ? 'EXECUTABLE' : 'FAILURE',
      matchedSize: rep?.sizeMatched,
    }
  }

  async cancelOrders(marketId: string, betId: string): Promise<void> {
    await this.rpc('cancelOrders', { marketId, instructions: [{ betId }] })
  }
}
