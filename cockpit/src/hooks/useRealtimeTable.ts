import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'

type ConnState = 'conectando' | 'ligado' | 'erro' | 'offline'

interface Options {
  /** coluna p/ ordenar a carga inicial */
  orderBy?: string
  ascending?: boolean
  limit?: number
}

/**
 * Carrega uma tabela e assina mudanças via Realtime (INSERT/UPDATE/DELETE).
 * Mantém um array em estado, atualizado ao vivo. Só-leitura.
 */
export function useRealtimeTable<T extends { id: string }>(
  table: string,
  { orderBy = 'criado_em', ascending = false, limit = 500 }: Options = {},
): { rows: T[]; conn: ConnState } {
  const [rows, setRows] = useState<T[]>([])
  const [conn, setConn] = useState<ConnState>(supabaseConfigured ? 'conectando' : 'offline')

  useEffect(() => {
    if (!supabaseConfigured) {
      setConn('offline')
      return
    }
    let alive = true

    void (async () => {
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .order(orderBy, { ascending })
        .limit(limit)
      if (!alive) return
      if (error) {
        console.error(`[realtime] carga inicial ${table}:`, error.message)
        setConn('erro')
        return
      }
      setRows((data ?? []) as T[])
    })()

    const channel = supabase
      .channel(`rt:${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        setRows((prev) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as T
            return prev.some((r) => r.id === row.id) ? prev : [row, ...prev].slice(0, limit)
          }
          if (payload.eventType === 'UPDATE') {
            const row = payload.new as T
            return prev.map((r) => (r.id === row.id ? row : r))
          }
          if (payload.eventType === 'DELETE') {
            const old = payload.old as { id?: string }
            return prev.filter((r) => r.id !== old.id)
          }
          return prev
        })
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setConn('ligado')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setConn('erro')
      })

    return () => {
      alive = false
      void supabase.removeChannel(channel)
    }
  }, [table, orderBy, ascending, limit])

  return { rows, conn }
}
