import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'

/** Refaz uma query em intervalo fixo. Para dados de alta frequência (ladder). */
export function usePoll<T>(
  table: string,
  { orderBy = 'capturado_em', ascending = false, limit = 400, everyMs = 2000 } = {},
): T[] {
  const [rows, setRows] = useState<T[]>([])

  useEffect(() => {
    if (!supabaseConfigured) return
    let alive = true

    const fetchOnce = async () => {
      const { data, error } = await supabase.from(table).select('*').order(orderBy, { ascending }).limit(limit)
      if (!alive) return
      if (error) {
        console.error(`[poll] ${table}:`, error.message)
        return
      }
      setRows((data ?? []) as T[])
    }

    void fetchOnce()
    const t = setInterval(() => void fetchOnce(), everyMs)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [table, orderBy, ascending, limit, everyMs])

  return rows
}
