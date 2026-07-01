// Lê e valida a configuração do ambiente (.env.local via node --env-file).

export type WorkerMode = 'mock' | 'real'

export interface BetfairConfig {
  appKey: string
  username: string
  password: string
  identityHost: string
  streamHost: string
  streamPort: number
  apiHost: string // Betting/Heartbeat API (Fase 4)
  marketIds: string[]
  ladderLevels: number
}

export interface PaperConfig {
  enabled: boolean
  strategies: string[]
  stake: number
  comissao: number
  bankroll: number
  tickMs: number
  pnlSnapMs: number
  orderTtlTicks: number
}

export interface Config {
  mode: WorkerMode
  supabaseUrl: string
  supabaseServiceKey: string
  ladderWriteIntervalMs: number
  realTrading: boolean // 🔒 Fase 4 — trava de dinheiro real
  betfair: BetfairConfig
  paper: PaperConfig
}

function req(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`Variável de ambiente obrigatória ausente: ${name}`)
  return v
}

export function loadConfig(): Config {
  const mode = (process.env.WORKER_MODE ?? 'mock') as WorkerMode
  if (mode !== 'mock' && mode !== 'real') {
    throw new Error(`WORKER_MODE inválido: ${mode} (use 'mock' ou 'real')`)
  }

  const cfg: Config = {
    mode,
    supabaseUrl: req('SUPABASE_URL'),
    supabaseServiceKey: req('SUPABASE_SERVICE_ROLE_KEY'),
    ladderWriteIntervalMs: Number(process.env.LADDER_WRITE_INTERVAL_MS ?? 2000),
    realTrading: (process.env.REAL_TRADING ?? 'off') === 'on',
    betfair: {
      appKey: process.env.BETFAIR_APP_KEY ?? '',
      username: process.env.BETFAIR_USERNAME ?? '',
      password: process.env.BETFAIR_PASSWORD ?? '',
      identityHost: process.env.BETFAIR_IDENTITY_HOST ?? 'identitysso.betfair.com',
      streamHost: process.env.BETFAIR_STREAM_HOST ?? 'stream-api.betfair.com',
      streamPort: Number(process.env.BETFAIR_STREAM_PORT ?? 443),
      apiHost: process.env.BETFAIR_API_HOST ?? 'api.betfair.com',
      marketIds: (process.env.BETFAIR_MARKET_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      ladderLevels: Number(process.env.BETFAIR_LADDER_LEVELS ?? 3),
    },
    paper: {
      enabled: (process.env.PAPER_ENABLED ?? 'true') !== 'false',
      strategies: (process.env.PAPER_STRATEGIES ?? 'baseline_nula,v1,momentum,breakout,zscore,spread_scalp')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      stake: Number(process.env.PAPER_STAKE ?? 10),
      comissao: Number(process.env.PAPER_COMISSAO ?? 0.065),
      bankroll: Number(process.env.PAPER_BANKROLL ?? 1000),
      tickMs: Number(process.env.PAPER_TICK_MS ?? 1000),
      pnlSnapMs: Number(process.env.PAPER_PNL_SNAP_MS ?? 5000),
      orderTtlTicks: Number(process.env.PAPER_ORDER_TTL_TICKS ?? 8),
    },
  }

  if (mode === 'real') {
    for (const [k, v] of Object.entries({
      BETFAIR_APP_KEY: cfg.betfair.appKey,
      BETFAIR_USERNAME: cfg.betfair.username,
      BETFAIR_PASSWORD: cfg.betfair.password,
    })) {
      if (!v) throw new Error(`WORKER_MODE=real exige ${k}`)
    }
    if (!cfg.betfair.marketIds.length) {
      throw new Error('WORKER_MODE=real exige BETFAIR_MARKET_IDS (ex.: 1.234567890)')
    }
  }

  return cfg
}
