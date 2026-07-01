import type { EstrategiaStats } from '../lib/stats'
import { corEstrategia } from '../lib/config'
import { money, signedMoney, pct } from '../lib/format'
import { Empty } from './Panel'

export function StrategyStats({ stats }: { stats: EstrategiaStats[] }) {
  if (!stats.length) return <Empty>Sem trades fechadas ainda.</Empty>

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
            <th className="pb-2 pr-3 font-medium">Estratégia</th>
            <th className="pb-2 pr-3 text-right font-medium">Trades</th>
            <th className="pb-2 pr-3 text-right font-medium">Win%</th>
            <th className="pb-2 pr-3 text-right font-medium">P&L líq.</th>
            <th className="pb-2 pr-3 text-right font-medium">P&L méd.</th>
            <th className="pb-2 pr-3 text-right font-medium">DD máx</th>
            <th className="pb-2 text-right font-medium">Sharpe</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {stats.map((s) => (
            <tr key={s.estrategia} className="border-t border-[var(--color-edge)]/60">
              <td className="py-2 pr-3">
                <span className="flex items-center gap-2 font-medium">
                  <span className="h-2 w-2 rounded-full" style={{ background: corEstrategia(s.estrategia) }} />
                  {s.estrategia}
                </span>
              </td>
              <td className="py-2 pr-3 text-right">{s.trades}</td>
              <td className="py-2 pr-3 text-right">{pct(s.winRate)}</td>
              <td className={`py-2 pr-3 text-right font-medium ${s.plLiquido > 0 ? 'text-[var(--color-up)]' : s.plLiquido < 0 ? 'text-[var(--color-down)]' : ''}`}>
                {signedMoney(s.plLiquido)}
              </td>
              <td className="py-2 pr-3 text-right">{signedMoney(s.plMedio)}</td>
              <td className="py-2 pr-3 text-right text-[var(--color-down)]">{money(s.drawdownMax)}</td>
              <td className="py-2 text-right">{s.sharpe.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
        Controle de sanidade: se <span className="font-semibold">baseline_nula</span> (entradas aleatórias) der lucro,
        o fill engine está otimista — conserte antes de confiar na v1.
      </p>
    </div>
  )
}
