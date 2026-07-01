import type { ReactNode } from 'react'

export function Panel({
  title,
  right,
  children,
  className = '',
}: {
  title: string
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`flex flex-col rounded-xl border border-[var(--color-edge)] bg-[var(--color-panel)] ${className}`}
    >
      <header className="flex items-center justify-between border-b border-[var(--color-edge)] px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
          {title}
        </h2>
        {right}
      </header>
      <div className="min-h-0 flex-1 p-4">{children}</div>
    </section>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-24 items-center justify-center text-sm text-[var(--color-muted)]">
      {children}
    </div>
  )
}
