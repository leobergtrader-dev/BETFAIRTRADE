// Logger minimalista com timestamp e nível.
type Level = 'debug' | 'info' | 'warn' | 'error'

const ORDER: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 }
const MIN = (process.env.LOG_LEVEL as Level) ?? 'info'

function emit(level: Level, scope: string, msg: string, extra?: unknown) {
  if (ORDER[level] < ORDER[MIN]) return
  const ts = new Date().toISOString()
  const line = `${ts} ${level.toUpperCase().padEnd(5)} [${scope}] ${msg}`
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  if (extra !== undefined) fn(line, extra)
  else fn(line)
}

export function logger(scope: string) {
  return {
    debug: (m: string, e?: unknown) => emit('debug', scope, m, e),
    info: (m: string, e?: unknown) => emit('info', scope, m, e),
    warn: (m: string, e?: unknown) => emit('warn', scope, m, e),
    error: (m: string, e?: unknown) => emit('error', scope, m, e),
  }
}
