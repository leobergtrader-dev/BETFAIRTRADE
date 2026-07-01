// Worker — Fase 1 (stream read-only).
// Monta o ladder em memória a partir do stream (mock ou real) e grava
// ladder_snaps no Supabase com throttle. NÃO envia ordens.

import { loadConfig } from './config.js'
import { logger } from './logger.js'
import { OrderBook } from './book/orderBook.js'
import { Persistence } from './supabase.js'
import { MockStream } from './stream/mockStream.js'
import { BetfairStream } from './betfair/stream.js'
import { login } from './betfair/auth.js'
import type { StreamSource } from './stream/source.js'
import { PaperEngine } from './paper/engine.js'
import { criarEstrategias } from './paper/strategies/index.js'

const log = logger('worker')

async function main() {
  const cfg = loadConfig()
  log.info(`iniciando — modo=${cfg.mode}`)

  // 🔒 Fase 4 — trava de dinheiro real. Recusa por segurança até a Fase 3
  // provar edge com dados sem delay. Ver worker/src/exec/realExecutor.ts.
  if (cfg.realTrading) {
    log.error('REAL_TRADING=on — Fase 4 está TRAVADA. Dinheiro real só após a Fase 3 provar edge. Abortando.')
    process.exit(1)
  }

  const book = new OrderBook()
  const db = new Persistence(cfg.supabaseUrl, cfg.supabaseServiceKey)

  let source: StreamSource
  if (cfg.mode === 'mock') {
    source = new MockStream(book, cfg.betfair.ladderLevels)
  } else {
    const token = await login(cfg.betfair)
    source = new BetfairStream(cfg.betfair, token, book)
  }

  // Gravação throttled: snapshot do ladder → ladder_snaps.
  let escrevendo = false
  const flush = async () => {
    if (escrevendo) return // evita sobreposição se a escrita demorar
    const rows = book.snapshotAll()
    if (!rows.length) return
    escrevendo = true
    try {
      const n = await db.writeSnapshots(rows, new Date().toISOString())
      log.info(`ladder_snaps +${n} (${book.size} seleções)`)
    } catch (e) {
      log.error('falha ao gravar snapshots', (e as Error).message)
    } finally {
      escrevendo = false
    }
  }
  const timer = setInterval(() => void flush(), cfg.ladderWriteIntervalMs)

  // ---- Paper engine (Fase 2) ----
  const timers: NodeJS.Timeout[] = [timer]
  let engine: PaperEngine | null = null
  if (cfg.paper.enabled) {
    const strategies = criarEstrategias(cfg.paper.strategies, cfg.paper.stake)
    engine = new PaperEngine(db, strategies, {
      comissao: cfg.paper.comissao,
      bankroll: cfg.paper.bankroll,
      orderTtlTicks: cfg.paper.orderTtlTicks,
    })
    log.info(`paper engine ligado — estratégias: ${cfg.paper.strategies.join(', ')} (stake ${cfg.paper.stake})`)
    if (cfg.paper.strategies.includes('v1')) {
      log.warn('DISCIPLINA: valide que baseline_nula ≈ 0 (após comissão) antes de confiar na v1.')
    }

    let avaliando = false
    timers.push(
      setInterval(() => {
        if (avaliando || !engine) return
        avaliando = true
        void engine
          .tick(book.views())
          .catch((e) => log.error('paper tick', (e as Error).message))
          .finally(() => (avaliando = false))
      }, cfg.paper.tickMs),
    )
    timers.push(
      setInterval(() => {
        if (!engine) return
        void db
          .insertPnlSnaps(engine.pnlSnapshot(book.views()))
          .catch((e) => log.error('pnl snapshot', (e as Error).message))
      }, cfg.paper.pnlSnapMs),
    )
  }

  await source.start()

  const shutdown = async (sig: string) => {
    log.info(`recebido ${sig} — encerrando`)
    for (const t of timers) clearInterval(t)
    await source.stop()
    await flush() // último snapshot
    process.exit(0)
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((e) => {
  log.error('fatal', (e as Error).message)
  process.exit(1)
})
