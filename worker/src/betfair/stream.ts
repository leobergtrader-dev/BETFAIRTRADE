// Cliente do Exchange Stream API: socket TLS, JSON por linha (CRLF).
// Fluxo: connection → authentication → marketSubscription → mcm (imagem+deltas).
// Cuida de heartbeat (watchdog), reconexão com backoff e retomada via
// initialClk/clk. Só LÊ o mercado — nenhuma ordem é enviada.

import tls from 'node:tls'
import { logger } from '../logger.js'
import type { BetfairConfig } from '../config.js'
import type { OrderBook } from '../book/orderBook.js'
import type { StreamSource } from '../stream/source.js'
import type { MarketChange, StreamMessage } from './types.js'

const log = logger('betfair-stream')

const AUTH_ID = 1
const SUB_ID = 2

export class BetfairStream implements StreamSource {
  private socket: tls.TLSSocket | null = null
  private buffer = ''
  private initialClk: string | undefined
  private clk: string | undefined
  private heartbeatMs = 5000
  private watchdog: NodeJS.Timeout | null = null
  private lastMsgAt = 0
  private attempts = 0
  private stopping = false
  // marketId -> selectionId -> nome
  private nomes = new Map<string, Map<number, string>>()
  // marketId -> eventName
  private eventos = new Map<string, string>()

  constructor(
    private cfg: BetfairConfig,
    private token: string,
    private book: OrderBook,
  ) {}

  async start(): Promise<void> {
    this.stopping = false
    this.connect()
  }

  async stop(): Promise<void> {
    this.stopping = true
    if (this.watchdog) clearInterval(this.watchdog)
    this.socket?.destroy()
    this.socket = null
  }

  private connect() {
    log.info(`conectando ${this.cfg.streamHost}:${this.cfg.streamPort}`)
    const socket = tls.connect({ host: this.cfg.streamHost, port: this.cfg.streamPort }, () => {
      log.info('socket TLS aberto')
    })
    this.socket = socket
    socket.setEncoding('utf8')

    socket.on('data', (chunk: string) => this.onData(chunk))
    socket.on('error', (err) => log.error('socket erro', err.message))
    socket.on('close', () => {
      if (this.watchdog) clearInterval(this.watchdog)
      if (this.stopping) return
      this.scheduleReconnect()
    })

    // Watchdog único: derruba o socket se o fluxo (incl. heartbeats) parar.
    this.lastMsgAt = Date.now()
    this.watchdog = setInterval(() => {
      if (Date.now() - this.lastMsgAt > this.heartbeatMs * 3) {
        log.warn('sem heartbeat — derrubando socket p/ reconectar')
        this.socket?.destroy()
      }
    }, this.heartbeatMs)
  }

  private scheduleReconnect() {
    this.attempts++
    const delay = Math.min(30_000, 1000 * 2 ** this.attempts) + Math.floor(Math.random() * 500)
    log.warn(`reconectando em ${delay}ms (tentativa ${this.attempts})`)
    setTimeout(() => {
      if (!this.stopping) this.connect()
    }, delay)
  }

  private send(msg: object) {
    this.socket?.write(JSON.stringify(msg) + '\r\n')
  }

  private onData(chunk: string) {
    this.buffer += chunk
    let idx: number
    while ((idx = this.buffer.indexOf('\r\n')) >= 0) {
      const line = this.buffer.slice(0, idx)
      this.buffer = this.buffer.slice(idx + 2)
      if (line.trim()) this.handle(line)
    }
  }

  private handle(line: string) {
    let msg: StreamMessage
    try {
      msg = JSON.parse(line) as StreamMessage
    } catch {
      log.warn(`linha inválida: ${line.slice(0, 120)}`)
      return
    }

    switch (msg.op) {
      case 'connection':
        log.info(`connectionId=${msg.connectionId}`)
        this.send({ op: 'authentication', id: AUTH_ID, appKey: this.cfg.appKey, session: this.token })
        break

      case 'status':
        if (msg.statusCode === 'FAILURE') {
          log.error(`status FAILURE ${msg.errorCode ?? ''} ${msg.errorMessage ?? ''}`)
          if (msg.connectionClosed) this.socket?.destroy()
          return
        }
        if (msg.id === AUTH_ID) {
          this.attempts = 0
          log.info('autenticado — subscrevendo mercado')
          this.subscribe()
        }
        break

      case 'mcm':
        if (msg.heartbeatMs) this.heartbeatMs = msg.heartbeatMs
        if (msg.initialClk) this.initialClk = msg.initialClk
        if (msg.clk) this.clk = msg.clk
        this.lastMsgAt = Date.now()
        if (msg.ct !== 'HEARTBEAT' && msg.mc) {
          for (const mc of msg.mc) this.applyMarketChange(mc)
        }
        break
    }
  }

  private subscribe() {
    const sub: Record<string, unknown> = {
      op: 'marketSubscription',
      id: SUB_ID,
      marketFilter: { marketIds: this.cfg.marketIds },
      marketDataFilter: { fields: ['EX_BEST_OFFERS', 'EX_TRADED'], ladderLevels: this.cfg.ladderLevels },
      heartbeatMs: this.heartbeatMs,
    }
    // Retomada após reconexão: resume o ponto com initialClk + clk.
    if (this.initialClk) sub.initialClk = this.initialClk
    if (this.clk) sub.clk = this.clk
    this.send(sub)
  }

  private applyMarketChange(mc: MarketChange) {
    const marketId = mc.id
    if (mc.marketDefinition) {
      if (mc.marketDefinition.eventName) this.eventos.set(marketId, mc.marketDefinition.eventName)
      if (mc.marketDefinition.runners) {
        const m = this.nomes.get(marketId) ?? new Map<number, string>()
        for (const r of mc.marketDefinition.runners) if (r.name) m.set(r.id, r.name)
        this.nomes.set(marketId, m)
      }
    }
    if (!mc.rc) return

    const evento = this.eventos.get(marketId) ?? marketId
    const mercado = mc.marketDefinition?.marketType ?? 'Exchange'
    for (const rc of mc.rc) {
      const selecao = this.nomes.get(marketId)?.get(rc.id) ?? String(rc.id)
      const meta = { marketKey: marketId, evento, mercado, selecao }
      if (rc.batb) this.book.bestOffers(meta, 'back', rc.batb)
      if (rc.batl) this.book.bestOffers(meta, 'lay', rc.batl)
      if (rc.trd) this.book.traded(meta, rc.trd)
      if (typeof rc.tv === 'number') this.book.tv(meta, rc.tv)
    }
  }
}
