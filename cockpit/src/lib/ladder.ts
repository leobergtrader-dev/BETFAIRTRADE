import type { LadderSnap } from './types'

export interface PrecoAoVivo {
  market_id: string
  selecao: string
  bestBack: number | null
  bestLay: number | null
  tv: number
  atualizadoEm: string
}

/**
 * Deriva o melhor back (maior preço) e melhor lay (menor preço) por seleção,
 * usando apenas o snapshot mais recente de cada uma.
 */
export function precosAoVivo(snaps: LadderSnap[]): PrecoAoVivo[] {
  // agrupa por seleção; guarda o timestamp mais recente visto
  const porSelecao = new Map<string, { ts: number; iso: string; rows: LadderSnap[] }>()
  for (const s of snaps) {
    const k = `${s.market_id}|${s.selecao}`
    const ts = new Date(s.capturado_em).getTime()
    const cur = porSelecao.get(k)
    if (!cur || ts > cur.ts) porSelecao.set(k, { ts, iso: s.capturado_em, rows: [s] })
    else if (ts === cur.ts) cur.rows.push(s)
  }

  const out: PrecoAoVivo[] = []
  for (const { iso, rows } of porSelecao.values()) {
    const back = rows.filter((r) => r.lado === 'back').map((r) => r.preco)
    const lay = rows.filter((r) => r.lado === 'lay').map((r) => r.preco)
    out.push({
      market_id: rows[0].market_id,
      selecao: rows[0].selecao,
      bestBack: back.length ? Math.max(...back) : null,
      bestLay: lay.length ? Math.min(...lay) : null,
      tv: Math.max(0, ...rows.map((r) => r.tv)),
      atualizadoEm: iso,
    })
  }
  return out.sort((a, b) => a.selecao.localeCompare(b.selecao))
}
