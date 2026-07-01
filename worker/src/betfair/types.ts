// Subconjunto do protocolo do Exchange Stream API (mensagens JSON por linha).
// Referência: developer.betfair.com — Exchange Stream API.

export interface ConnectionMessage {
  op: 'connection'
  connectionId: string
}

export interface StatusMessage {
  op: 'status'
  id?: number
  statusCode?: 'SUCCESS' | 'FAILURE'
  connectionClosed?: boolean
  errorCode?: string
  errorMessage?: string
  connectionsAvailable?: number
}

// Runner change: níveis best (batb/batl) e traded (trd) chegam como deltas.
export interface RunnerChange {
  id: number // selectionId
  batb?: [number, number, number][] // [level, price, size] — best available to back
  batl?: [number, number, number][] // best available to lay
  trd?: [number, number][] // [price, size] — traded
  tv?: number // total matched na seleção
}

export interface MarketDefinition {
  status?: string // OPEN | SUSPENDED | CLOSED
  eventName?: string
  marketType?: string
  runners?: { id: number; name?: string; status?: string }[]
}

export interface MarketChange {
  id: string // marketId (1.234...)
  img?: boolean // true = imagem (substitui), senão delta
  marketDefinition?: MarketDefinition
  rc?: RunnerChange[]
}

export interface MarketChangeMessage {
  op: 'mcm'
  id?: number
  ct?: 'SUB_IMAGE' | 'RESUB_DELTA' | 'HEARTBEAT'
  clk?: string
  initialClk?: string
  conflateMs?: number
  heartbeatMs?: number
  pt?: number // publish time (epoch ms)
  mc?: MarketChange[]
}

export type StreamMessage = ConnectionMessage | StatusMessage | MarketChangeMessage
