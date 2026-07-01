// Mark-to-market back/lay (modelo "green up") + comissão.
//
// Convenção de stake: `stake` é sempre o backer's stake (o valor apostado no
// back; para o lay, é a aposta do apostador contra quem você lança = sua
// liability é stake*(odds-1)).
//
// Para fechar/avaliar uma posição agora, você faz a operação oposta ao preço
// corrente e calcula o lucro garantido ("verde"):
//
//   BACK entrou em O_in, fecha com LAY em O_now:
//     pl = stake * (O_in - O_now) / O_now      // lucra quando a odd CAI
//
//   LAY entrou em O_in, fecha com BACK em O_now:
//     pl = stake * (O_now - O_in) / O_now      // lucra quando a odd SOBE
//
// A comissão da Betfair incide só sobre ganho de mercado POSITIVO.

import type { Lado } from './types'

export function plBruto(lado: Lado, stake: number, oddsIn: number, oddsNow: number): number {
  if (oddsNow <= 0) return 0
  return lado === 'back'
    ? (stake * (oddsIn - oddsNow)) / oddsNow
    : (stake * (oddsNow - oddsIn)) / oddsNow
}

export function aplicarComissao(plBrutoValor: number, comissaoRate: number): number {
  const comissao = plBrutoValor > 0 ? plBrutoValor * comissaoRate : 0
  return plBrutoValor - comissao
}

/** P&L líquido marcado a mercado de uma posição aberta. */
export function markToMarket(
  lado: Lado,
  stake: number,
  oddsIn: number,
  oddsNow: number,
  comissaoRate: number,
): number {
  return aplicarComissao(plBruto(lado, stake, oddsIn, oddsNow), comissaoRate)
}
