// Fase 4 — abstração de EXECUÇÃO. A ideia do brief: "mesmo código de estratégia,
// execução real". As estratégias (Strategy) e o fill engine já são agnósticos;
// a troca entre papel e dinheiro real acontece atrás deste contrato.
//
// 🔒 No paper trading (Fases 0–3), a execução É o PaperEngine (insere paper_orders
// e casa pelo modelo pessimista de tv). Este Executor só passa a ser usado na
// Fase 4, quando as ordens vão para a Betting API real — e SÓ se a Fase 3 provar
// edge com dados sem delay. Ver RealExecutor (travado).

import type { Lado } from '../paper/types.js'

export interface OrdemReal {
  marketId: string // 1.234567890
  selectionId: number
  lado: Lado
  preco: number
  stake: number
  ref?: string // customer reference
}

export interface ResultadoColocacao {
  orderId: string
  status: 'EXECUTABLE' | 'EXECUTION_COMPLETE' | 'PENDING' | 'FAILURE'
  matchedSize?: number
}

export interface Executor {
  placeOrder(o: OrdemReal): Promise<ResultadoColocacao>
  cancelOrder(marketId: string, orderId: string): Promise<void>
}
