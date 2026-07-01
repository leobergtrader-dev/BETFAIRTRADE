import type { OpenPosition } from '../lib/positions'
import { odds, money, signedMoney } from '../lib/format'
import { Empty } from './Panel'

function LadoTag({ lado }: { lado: 'back' | 'lay' }) {
  const cls = lado === 'back' ? 'bg-sky-500/15 text-sky-300' : 'bg-rose-500/15 text-rose-300'
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${cls}`}>{lado}</span>
}

export function OpenPositions({ posicoes }: { posicoes: OpenPosition[] }) {
  if (!posicoes.length) return <Empty>Nenhuma posição aberta.</Empty>

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
            <th className="pb-2 pr-3 font-medium">Seleção</th>
            <th className="pb-2 pr-3 font-medium">Lado</th>
            <th className="pb-2 pr-3 text-right font-medium">Entrada</th>
            <th className="pb-2 pr-3 text-right font-medium">Atual</th>
            <th className="pb-2 pr-3 text-right font-medium">Stake</th>
            <th className="pb-2 text-right font-medium">P&L (m2m)</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {posicoes.map((p) => {
            const cor = p.plNaoRealizado > 0 ? 'text-[var(--color-up)]' : p.plNaoRealizado < 0 ? 'text-[var(--color-down)]' : ''
            return (
              <tr key={p.order.id} className="border-t border-[var(--color-edge)]/60">
                <td className="py-2 pr-3">
                  <div className="font-medium">{p.order.selecao}</div>
                  <div className="text-[11px] text-[var(--color-muted)]">{p.evento} · {p.order.estrategia}</div>
                </td>
                <td className="py-2 pr-3"><LadoTag lado={p.order.lado} /></td>
                <td className="py-2 pr-3 text-right">{odds(p.order.preco)}</td>
                <td className="py-2 pr-3 text-right">{p.precoAtual != null ? odds(p.precoAtual) : '—'}</td>
                <td className="py-2 pr-3 text-right">{money(p.order.stake)}</td>
                <td className={`py-2 text-right font-medium ${cor}`}>{signedMoney(p.plNaoRealizado)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
