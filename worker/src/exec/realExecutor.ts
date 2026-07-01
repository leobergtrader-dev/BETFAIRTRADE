// Fase 4 — executor de dinheiro REAL. 🔒 TRAVADO POR DESIGN.
//
// Restrição não-negociável do brief:
//   "NÃO ligar dinheiro antes da Fase 3 provar edge. Confiança falsa custa caro."
//
// Este executor só deve existir quando:
//   1. A Fase 3 provou edge com dados SEM DELAY (live key), e
//   2. Você conscientemente destravou (REAL_TRADING=on), e
//   3. Começou com stake MÍNIMO + Heartbeat armado.
//
// Até lá, construir/usar este executor lança erro. A integração do fill real
// (ordens vindas do order stream, não do modelo de tv) é trabalho explícito da
// Fase 4 e permanece NÃO IMPLEMENTADA de propósito — para não haver caminho
// acidental para produção.

import type { Executor, OrdemReal, ResultadoColocacao } from './executor.js'
import type { BettingApi } from '../betfair/betting.js'

export class RealExecutor implements Executor {
  constructor(
    _betting: BettingApi,
    destravado: boolean,
  ) {
    if (!destravado) {
      throw new Error(
        'RealExecutor TRAVADO: dinheiro real exige REAL_TRADING=on E edge provado na Fase 3 (dados sem delay). ' +
          'Veja worker/src/exec/realExecutor.ts.',
      )
    }
    // Mesmo destravado, a execução real ainda não está implementada.
    throw new Error(
      'RealExecutor não implementado: a Fase 4 (fill via order stream real + Heartbeat) é trabalho ' +
        'consciente a fazer só depois que a Fase 3 provar edge. Recusando para evitar caminho acidental.',
    )
  }

  async placeOrder(_o: OrdemReal): Promise<ResultadoColocacao> {
    throw new Error('RealExecutor.placeOrder não implementado (Fase 4 travada).')
  }

  async cancelOrder(_marketId: string, _orderId: string): Promise<void> {
    throw new Error('RealExecutor.cancelOrder não implementado (Fase 4 travada).')
  }
}
