import type { PaperOrder } from '../lib/types'
import { odds, money, hora } from '../lib/format'
import { Empty } from './Panel'

const STATUS_CLS: Record<PaperOrder['status'], string> = {
  casada: 'bg-emerald-500/15 text-emerald-300',
  pendente: 'bg-amber-500/15 text-amber-300',
  cancelada: 'bg-gray-500/15 text-gray-400',
}

export function FillLog({ orders }: { orders: PaperOrder[] }) {
  if (!orders.length) return <Empty>Sem ordens simuladas ainda.</Empty>

  return (
    <ul className="flex flex-col divide-y divide-[var(--color-edge)]/60">
      {orders.slice(0, 40).map((o) => (
        <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${o.lado === 'back' ? 'text-sky-300' : 'text-rose-300'}`}>
              {o.lado}
            </span>
            <span className="truncate font-medium">{o.selecao}</span>
            <span className="tabular shrink-0 text-[var(--color-muted)]">
              {odds(o.preco)} · {money(o.stake)}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${STATUS_CLS[o.status]}`}>
              {o.status}
            </span>
            <span className="tabular w-16 text-right text-[11px] text-[var(--color-muted)]">
              {hora(o.casada_em ?? o.criada_em)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}
