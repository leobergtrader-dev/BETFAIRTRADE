import { signedMoney, money } from '../lib/format'

type ConnState = 'conectando' | 'ligado' | 'erro' | 'offline'

const CONN_LABEL: Record<ConnState, { txt: string; cls: string }> = {
  ligado: { txt: 'Realtime ligado', cls: 'bg-[var(--color-up)]' },
  conectando: { txt: 'conectando…', cls: 'bg-amber-400 animate-pulse' },
  erro: { txt: 'erro de conexão', cls: 'bg-[var(--color-down)]' },
  offline: { txt: 'sem credenciais', cls: 'bg-gray-500' },
}

function Kpi({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wider text-[var(--color-muted)]">{label}</span>
      <span className={`tabular text-xl font-semibold ${color ?? ''}`}>{value}</span>
    </div>
  )
}

export function Header({
  equity,
  plRealizado,
  plNaoRealizado,
  conn,
}: {
  equity: number
  plRealizado: number
  plNaoRealizado: number
  conn: ConnState
}) {
  const c = CONN_LABEL[conn]
  const sign = (v: number) => (v > 0 ? 'text-[var(--color-up)]' : v < 0 ? 'text-[var(--color-down)]' : '')

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--color-edge)] bg-[var(--color-panel)] px-5 py-4">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--color-panel-2)] text-lg">🐎</div>
        <div>
          <h1 className="text-base font-semibold leading-tight">Betfair Paper Trader</h1>
          <p className="text-xs text-[var(--color-muted)]">Cockpit · Protocolo 0 · paper trading (sem dinheiro real)</p>
        </div>
      </div>

      <div className="flex items-center gap-8">
        <Kpi label="Equity" value={money(equity)} />
        <Kpi label="P&L realizado" value={signedMoney(plRealizado)} color={sign(plRealizado)} />
        <Kpi label="P&L não realizado" value={signedMoney(plNaoRealizado)} color={sign(plNaoRealizado)} />
        <div className="flex items-center gap-2 rounded-full border border-[var(--color-edge)] bg-[var(--color-panel-2)] px-3 py-1.5">
          <span className={`h-2 w-2 rounded-full ${c.cls}`} />
          <span className="text-xs text-[var(--color-muted)]">{c.txt}</span>
        </div>
      </div>
    </header>
  )
}
