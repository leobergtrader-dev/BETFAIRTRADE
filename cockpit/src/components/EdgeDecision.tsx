import type { EdgeDecisao, Veredito } from '../lib/edge'
import { signedMoney } from '../lib/format'
import { Empty } from './Panel'

const ESTILO: Record<Veredito, { badge: string; borda: string; rotulo: string }> = {
  SEGUE: { badge: 'bg-emerald-500/20 text-emerald-300', borda: 'border-emerald-500/40', rotulo: 'SEGUE' },
  NAO_SEGUE: { badge: 'bg-rose-500/20 text-rose-300', borda: 'border-rose-500/40', rotulo: 'NÃO SEGUE' },
  INSUFICIENTE: { badge: 'bg-slate-500/20 text-slate-300', borda: 'border-slate-500/40', rotulo: 'INSUFICIENTE' },
  FILL_SUSPEITO: { badge: 'bg-amber-500/20 text-amber-300', borda: 'border-amber-500/40', rotulo: 'FILL SUSPEITO' },
}

function Mini({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">{label}</span>
      <span className={`tabular text-sm font-semibold ${color ?? ''}`}>{value}</span>
    </div>
  )
}

export function EdgeDecision({ decisao }: { decisao: EdgeDecisao }) {
  const { veredito, titulo, motivos, baseline, v1, edgePorTrade } = decisao
  const est = ESTILO[veredito]
  const sign = (v: number) => (v > 0 ? 'text-[var(--color-up)]' : v < 0 ? 'text-[var(--color-down)]' : '')

  return (
    <div className={`flex flex-col gap-3 rounded-lg border ${est.borda} bg-[var(--color-panel-2)] p-3`}>
      <div className="flex items-center gap-3">
        <span className={`rounded px-2 py-0.5 text-xs font-bold ${est.badge}`}>{est.rotulo}</span>
        <span className="text-sm font-medium">{titulo}</span>
      </div>

      {baseline && v1 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Mini label="baseline P&L" value={signedMoney(baseline.plLiquido)} color={sign(baseline.plLiquido)} />
          <Mini label="v1 P&L" value={signedMoney(v1.plLiquido)} color={sign(v1.plLiquido)} />
          <Mini label="edge/trade" value={edgePorTrade != null ? edgePorTrade.toFixed(3) : '—'} color={sign(edgePorTrade ?? 0)} />
          <Mini label="Sharpe v1 / base" value={`${v1.sharpe.toFixed(2)} / ${baseline.sharpe.toFixed(2)}`} />
        </div>
      )}

      <ul className="flex flex-col gap-1 text-[12px] text-[var(--color-muted)]">
        {motivos.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>

      {veredito === 'SEGUE' && (
        <p className="text-[11px] text-emerald-300/80">
          Edge no papel ≠ edge real. Só valida de verdade com dados sem delay (live key) na Fase 3/4.
        </p>
      )}
      {!baseline && !v1 && <Empty>Sem trades ainda.</Empty>}
    </div>
  )
}
