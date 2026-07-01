import { useMemo } from 'react'
import type { PnlSnap } from '../lib/types'
import { corEstrategia } from '../lib/config'
import { money } from '../lib/format'
import { Empty } from './Panel'

const W = 800
const H = 280
const PAD = { t: 16, r: 16, b: 24, l: 56 }

interface Serie {
  estrategia: string
  cor: string
  pts: { t: number; v: number }[]
}

export function EquityCurve({ snaps }: { snaps: PnlSnap[] }) {
  const { series, xMin, xMax, yMin, yMax } = useMemo(() => {
    const grupos = new Map<string, { t: number; v: number }[]>()
    for (const s of snaps) {
      const arr = grupos.get(s.estrategia) ?? []
      arr.push({ t: new Date(s.capturado_em).getTime(), v: s.equity })
      grupos.set(s.estrategia, arr)
    }
    const series: Serie[] = [...grupos.entries()].map(([estrategia, pts]) => ({
      estrategia,
      cor: corEstrategia(estrategia),
      pts: pts.sort((a, b) => a.t - b.t),
    }))

    const allT = series.flatMap((s) => s.pts.map((p) => p.t))
    const allV = series.flatMap((s) => s.pts.map((p) => p.v))
    return {
      series,
      xMin: Math.min(...allT),
      xMax: Math.max(...allT),
      yMin: Math.min(...allV, 0),
      yMax: Math.max(...allV, 0),
    }
  }, [snaps])

  if (!series.length) return <Empty>Sem snapshots de P&L ainda. Rode o seed (`npm run seed`).</Empty>

  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1
  const x = (t: number) => PAD.l + ((t - xMin) / xRange) * (W - PAD.l - PAD.r)
  const y = (v: number) => H - PAD.b - ((v - yMin) / yRange) * (H - PAD.t - PAD.b)

  // Linhas de grade horizontais (4 níveis).
  const gridVals = Array.from({ length: 4 }, (_, i) => yMin + (yRange * (i + 1)) / 4)
  const zeroY = y(0)

  return (
    <div className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" role="img">
        {gridVals.map((gv, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(gv)} y2={y(gv)} stroke="var(--color-edge)" strokeWidth={1} />
            <text x={8} y={y(gv) + 4} fill="var(--color-muted)" fontSize={11} className="tabular">
              {money(gv)}
            </text>
          </g>
        ))}
        {yMin < 0 && yMax > 0 && (
          <line x1={PAD.l} x2={W - PAD.r} y1={zeroY} y2={zeroY} stroke="var(--color-muted)" strokeDasharray="3 3" strokeWidth={1} />
        )}
        {series.map((s) => (
          <polyline
            key={s.estrategia}
            fill="none"
            stroke={s.cor}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={s.pts.map((p) => `${x(p.t)},${y(p.v)}`).join(' ')}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {series.map((s) => (
          <span key={s.estrategia} className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <span className="h-2 w-3 rounded-sm" style={{ background: s.cor }} />
            {s.estrategia}
          </span>
        ))}
      </div>
    </div>
  )
}
