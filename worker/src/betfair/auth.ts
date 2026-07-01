// Login "interactive" (não-cert) na Betfair → session token (SSOID).
// Suficiente para dev/stream. Login por certificado fica para a fase real, se preciso.
//
// ⚠️ O host de identity pode diferir no produto .bet.br — configurável via env.

import { logger } from '../logger.js'
import type { BetfairConfig } from '../config.js'

const log = logger('betfair-auth')

interface LoginResponse {
  token?: string
  product?: string
  status?: string
  error?: string
}

export async function login(cfg: BetfairConfig): Promise<string> {
  const url = `https://${cfg.identityHost}/api/login`
  const body = new URLSearchParams({ username: cfg.username, password: cfg.password })

  log.info(`login → ${url}`)
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-Application': cfg.appKey,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body,
  })

  if (!res.ok) throw new Error(`login HTTP ${res.status} ${res.statusText}`)
  const data = (await res.json()) as LoginResponse
  if (data.status !== 'SUCCESS' || !data.token) {
    throw new Error(`login falhou: status=${data.status} error=${data.error ?? '—'}`)
  }
  log.info(`login OK (product=${data.product})`)
  return data.token
}
