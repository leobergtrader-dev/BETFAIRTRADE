import type { LadderView } from '../book/orderBook.js'

export type Lado = 'back' | 'lay'

/** Ordem que a estratégia deseja colocar (a seleção é a da view). */
export interface OrderIntent {
  lado: Lado
  preco: number
  stake: number
}

/** Posição aberta que o engine informa à estratégia. */
export interface Position {
  lado: Lado
  preco: number
  stake: number
}

/**
 * Estratégia plugável. Recebe a view do ladder e a posição corrente (ou null)
 * e devolve ordens desejadas — ou null. O engine decide se cada ordem é entrada
 * ou saída (pela existência de posição) e aplica o fill pessimista.
 */
export interface Strategy {
  nome: string
  onTick(view: LadderView, posicao: Position | null): OrderIntent[] | null
}
