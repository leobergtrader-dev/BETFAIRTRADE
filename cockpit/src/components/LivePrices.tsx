import { useRef } from 'react'
import type { PrecoAoVivo } from '../lib/ladder'
import { odds, timeAgo } from '../lib/format'
import { Empty } from './Panel'

function Seta({ dir }: { dir: 'up' | 'down' | null }) {
  if (dir === 'up') return <span className="text-[var(--color-up)]">▲</span>
  if (dir === 'down') return <span className="text-[var(--color-down)]">▼</span>
  return <span className="text-[var(--color-muted)]">·</span>
}

export function LivePrices({
  precos,
  eventoPorMercado,
}: {
  precos: PrecoAoVivo[]
  eventoPorMercado: Map<string, string>
}) {
  // guarda o último bestBack por seleção p/ indicar direção do movimento
  const prev = useRef(new Map<string, number>())

  if (!precos.length)
    return <Empty>Sem ladder ainda. Rode o worker: <code className="font-mono">cd worker &amp;&amp; npm run dev</code></Empty>

  const dirs = new Map<string, 'up' | 'down' | null>()
  for (const p of precos) {
    const k = `${p.market_id}|${p.selecao}`
    const anterior = prev.current.get(k)
    const atual = p.bestBack
    dirs.set(k, atual == null || anterior == null || atual === anterior ? null : atual > anterior ? 'up' : 'down')
    if (atual != null) prev.current.set(k, atual)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
            <th className="pb-2 pr-3 font-medium">Seleção</th>
            <th className="pb-2 pr-3 text-right font-medium">Best back</th>
            <th className="pb-2 pr-3 text-right font-medium">Best lay</th>
            <th className="pb-2 pr-3 text-right font-medium">Vol. neg.</th>
            <th className="pb-2 text-right font-medium">Atualizado</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {precos.map((p) => {
            const k = `${p.market_id}|${p.selecao}`
            return (
              <tr key={k} className="border-t border-[var(--color-edge)]/60">
                <td className="py-2 pr-3">
                  <div className="font-medium">{p.selecao}</div>
                  <div className="text-[11px] text-[var(--color-muted)]">{eventoPorMercado.get(p.market_id) ?? '—'}</div>
                </td>
                <td className="py-2 pr-3 text-right">
                  <span className="mr-1"><Seta dir={dirs.get(k) ?? null} /></span>
                  <span className="text-sky-300">{p.bestBack != null ? odds(p.bestBack) : '—'}</span>
                </td>
                <td className="py-2 pr-3 text-right text-rose-300">{p.bestLay != null ? odds(p.bestLay) : '—'}</td>
                <td className="py-2 pr-3 text-right text-[var(--color-muted)]">{Math.round(p.tv).toLocaleString('pt-BR')}</td>
                <td className="py-2 text-right text-[11px] text-[var(--color-muted)]">{timeAgo(p.atualizadoEm)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
