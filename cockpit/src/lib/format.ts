const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const num2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct1 = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

export const money = (v: number) => brl.format(v)
export const signedMoney = (v: number) => (v > 0 ? '+' : '') + brl.format(v)
export const odds = (v: number) => num2.format(v)
export const pct = (v: number) => pct1.format(v)

export function timeAgo(iso: string): string {
  const d = new Date(iso).getTime()
  const s = Math.round((Date.now() - d) / 1000)
  if (s < 60) return `${s}s atrás`
  const m = Math.round(s / 60)
  if (m < 60) return `${m}min atrás`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h atrás`
  return new Date(iso).toLocaleDateString('pt-BR')
}

export const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
