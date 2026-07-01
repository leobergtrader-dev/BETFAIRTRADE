// Mark-to-market back/lay ("green up") + comissão. Espelha cockpit/src/lib/pnl.ts
// (mantido em separado para não acoplar os dois pacotes).
//
//   BACK entrou em O_in, fecha com LAY em O_now:  pl = stake*(O_in - O_now)/O_now
//   LAY  entrou em O_in, fecha com BACK em O_now: pl = stake*(O_now - O_in)/O_now
//
// Comissão incide só sobre ganho de mercado POSITIVO.

import type { Lado } from './types.js'

export function plBruto(lado: Lado, stake: number, oddsIn: number, oddsNow: number): number {
  if (oddsNow <= 0) return 0
  return lado === 'back'
    ? (stake * (oddsIn - oddsNow)) / oddsNow
    : (stake * (oddsNow - oddsIn)) / oddsNow
}

export function comissaoSobre(plBrutoValor: number, rate: number): number {
  return plBrutoValor > 0 ? plBrutoValor * rate : 0
}

export function markToMarket(
  lado: Lado,
  stake: number,
  oddsIn: number,
  oddsNow: number,
  rate: number,
): number {
  const bruto = plBruto(lado, stake, oddsIn, oddsNow)
  return bruto - comissaoSobre(bruto, rate)
}

export const round2 = (n: number) => Math.round(n * 100) / 100
