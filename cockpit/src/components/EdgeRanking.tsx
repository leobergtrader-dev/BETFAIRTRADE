import type { EdgeMulti, Veredito } from '../lib/edge'
import { corEstrategia } from '../lib/config'
import { signedMoney } from '../lib/format'
import { Empty } from './Panel'

const BADGE: Record<Veredito, string> = {
  SEGUE: 'bg-emerald-500/20 text-emerald-300',
  NAO_SEGUE: 'bg-rose-500/20 text-rose-300',
  INSUFICIENTE: 'bg-slate-500/20 text-slate-300',
  FILL_SUSPEITO: 'bg-amber-500/20 text-amber-300',
}
const ROTULO: Record<Veredito, string> = {
  SEGUE: 'SEGUE',
  NAO_SEGUE: 'NÃO SEGUE',
  INSUFICIENTE: 'INSUF.',
  FILL_SUSPEITO: 'SUSPEITO',
}

export function EdgeRanking({ multi }: { multi: EdgeMulti }) {
  const { baseline, fillSuspeito, itens } = multi
  if (!baseline && !itens.length) return <Empty>Sem trades ainda. Rode o worker.</Empty>
  const sign = (v: number) => (v > 0 ? 'text-[var(--color-up)]' : v < 0 ? 'text-[var(--color-down)]' : '')

  return (
    <div className="flex flex-col gap-3">
      {fillSuspeito && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-200">
          ⚠️ <b>FILL SUSPEITO</b>: a baseline_nula (aleatória) está lucrando após comissão. O modelo de fill está
          otimista — <b>todos</b> os resultados abaixo são pouco confiáveis até consertar. É exatamente o alerta do brief.
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
              <th className="pb-2 pr-3 font-medium">Estratégia</th>
              <th className="pb-2 pr-3 text-right font-medium">Trades</th>
              <th className="pb-2 pr-3 text-right font-medium">P&L líq.</th>
              <th className="pb-2 pr-3 text-right font-medium">edge/trade</th>
              <th className="pb-2 pr-3 text-right font-medium">Sharpe</th>
              <th className="pb-2 text-right font-medium">Veredito</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {baseline && (
              <tr className="border-t border-[var(--color-edge)]/60 text-[var(--color-muted)]">
                <td className="py-2 pr-3">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: corEstrategia('baseline_nula') }} />
                    baseline_nula <span className="text-[10px]">(controle)</span>
                  </span>
                </td>
                <td className="py-2 pr-3 text-right">{baseline.trades}</td>
                <td className={`py-2 pr-3 text-right ${sign(baseline.plLiquido)}`}>{signedMoney(baseline.plLiquido)}</td>
                <td className="py-2 pr-3 text-right">—</td>
                <td className="py-2 pr-3 text-right">{baseline.sharpe.toFixed(2)}</td>
                <td className="py-2 text-right text-[11px]">referência</td>
              </tr>
            )}
            {itens.map((it) => (
              <tr key={it.stats.estrategia} className="border-t border-[var(--color-edge)]/60">
                <td className="py-2 pr-3">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2 w-2 rounded-full" style={{ background: corEstrategia(it.stats.estrategia) }} />
                    {it.stats.estrategia}
                  </span>
                </td>
                <td className="py-2 pr-3 text-right">{it.stats.trades}</td>
                <td className={`py-2 pr-3 text-right font-medium ${sign(it.stats.plLiquido)}`}>{signedMoney(it.stats.plLiquido)}</td>
                <td className={`py-2 pr-3 text-right ${sign(it.edgePorTrade)}`}>{it.edgePorTrade.toFixed(3)}</td>
                <td className="py-2 pr-3 text-right">{it.stats.sharpe.toFixed(2)}</td>
                <td className="py-2 text-right">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${BADGE[it.veredito]}`}>{ROTULO[it.veredito]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-[var(--color-muted)]">
        Edge no papel ≠ edge real. Só vale com dados sem delay (live key). SEGUE aqui = candidata a validar na Fase 3, não licença para dinheiro real.
      </p>
    </div>
  )
}
