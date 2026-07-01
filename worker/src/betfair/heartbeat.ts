// Fase 4 — Heartbeat API ("homem morto"). Se o worker cair e parar de bater o
// heartbeat, a Betfair cancela as ordens abertas após o timeout. Proteção
// obrigatória quando houver dinheiro real em jogo. NÃO usado no paper.

import { logger } from '../logger.js'

const log = logger('betfair-heartbeat')

interface HeartbeatConfig {
  appKey: string
  sessionToken: string
  apiHost: string
}

export class Heartbeat {
  private timer: NodeJS.Timeout | null = null

  constructor(
    private cfg: HeartbeatConfig,
    private timeoutSeconds = 10,
  ) {}

  private async bater(): Promise<void> {
    const url = `https://${this.cfg.apiHost}/exchange/heartbeat/json-rpc/v1`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'X-Application': this.cfg.appKey,
        'X-Authentication': this.cfg.sessionToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'HeartbeatAPING/v1.0/heartbeat',
        params: { preferredTimeoutSeconds: this.timeoutSeconds },
        id: 1,
      }),
    })
    if (!res.ok) log.error(`heartbeat HTTP ${res.status}`)
  }

  /** Bate a cada ~metade do timeout para manter o "homem morto" armado. */
  start() {
    const intervalo = Math.max(2000, (this.timeoutSeconds * 1000) / 2)
    this.timer = setInterval(() => void this.bater(), intervalo)
    log.info(`heartbeat armado (timeout ${this.timeoutSeconds}s)`)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }
}
