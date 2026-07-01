import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'

/** Carga única (sem Realtime) — para tabelas de referência (markets, ladder). */
export function useTableOnce<T>(
  table: string,
  opts: { orderBy?: string; ascending?: boolean; limit?: number } = {},
): T[] {
  const { orderBy = 'criado_em', ascending = false, limit = 1000 } = opts
  const [rows, setRows] = useState<T[]>([])

  useEffect(() => {
    if (!supabaseConfigured) return
    let alive = true
    void (async () => {
      const { data, error } = await supabase.from(table).select('*').order(orderBy, { ascending }).limit(limit)
      if (!alive) return
      if (error) {
        console.error(`[load] ${table}:`, error.message)
        return
      }
      setRows((data ?? []) as T[])
    })()
    return () => {
      alive = false
    }
  }, [table, orderBy, ascending, limit])

  return rows
}
