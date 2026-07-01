// Tipos espelhando o schema do Supabase (supabase/schema.sql).

export type Lado = 'back' | 'lay'
export type OrderStatus = 'pendente' | 'casada' | 'cancelada'
export type MarketStatus = 'aberto' | 'suspenso' | 'fechado'

export interface Market {
  id: string
  evento: string
  mercado: string
  selecao: string
  inicio_em: string | null
  status: MarketStatus
  criado_em: string
}

export interface LadderSnap {
  id: string
  market_id: string
  selecao: string
  lado: Lado
  preco: number
  volume: number
  tv: number
  capturado_em: string
}

export interface PaperOrder {
  id: string
  market_id: string
  selecao: string
  lado: Lado
  preco: number
  stake: number
  vol_a_frente: number
  status: OrderStatus
  estrategia: string
  criada_em: string
  casada_em: string | null
}

export interface PaperTrade {
  id: string
  market_id: string
  estrategia: string
  entrada_order_id: string | null
  saida_order_id: string | null
  pl_bruto: number
  comissao: number
  pl_liquido: number
  fechada_em: string
}

export interface PnlSnap {
  id: string
  estrategia: string
  equity: number
  pl_realizado: number
  pl_nao_realizado: number
  capturado_em: string
}

export interface Strategy {
  id: string
  nome: string
  params_json: Record<string, unknown>
  ativa: boolean
  criada_em: string
}
