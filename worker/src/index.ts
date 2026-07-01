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

const log = logger('worker')

async function main() {
  const cfg = loadConfig()
  log.info(`iniciando — modo=${cfg.mode}`)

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

  await source.start()

  const shutdown = async (sig: string) => {
    log.info(`recebido ${sig} — encerrando`)
    clearInterval(timer)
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
