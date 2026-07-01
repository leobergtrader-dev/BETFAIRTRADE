// Aplica supabase/schema.sql no Postgres do Supabase.
// Tenta conexão direta e, se falhar, o session pooler (IPv4).
// Precisa de SUPABASE_DB_PASSWORD no .env.local.
//
// Uso (de cockpit/):  node --env-file=.env.local scripts/apply-schema.mjs

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import pg from 'pg'

const __dir = dirname(fileURLToPath(import.meta.url))
const sql = readFileSync(resolve(__dir, '../../supabase/schema.sql'), 'utf8')

const url = process.env.VITE_SUPABASE_URL ?? ''
const ref = url.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
const pwd = process.env.SUPABASE_DB_PASSWORD
if (!ref || !pwd) {
  console.error('Faltam VITE_SUPABASE_URL e/ou SUPABASE_DB_PASSWORD no .env.local')
  process.exit(1)
}

const region = process.env.SUPABASE_DB_REGION || 'us-east-2'
const candidatos = [
  { nome: 'direct', conn: `postgresql://postgres:${encodeURIComponent(pwd)}@db.${ref}.supabase.co:5432/postgres` },
  { nome: 'pooler aws-0', conn: `postgresql://postgres.${ref}:${encodeURIComponent(pwd)}@aws-0-${region}.pooler.supabase.com:5432/postgres` },
  { nome: 'pooler aws-1', conn: `postgresql://postgres.${ref}:${encodeURIComponent(pwd)}@aws-1-${region}.pooler.supabase.com:5432/postgres` },
]

async function tentar({ nome, conn }) {
  const client = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 12000 })
  await client.connect()
  console.log(`· conectado via ${nome}`)
  await client.query(sql)
  await client.end()
}

let ok = false
for (const c of candidatos) {
  try {
    await tentar(c)
    ok = true
    break
  } catch (e) {
    console.warn(`· ${c.nome} falhou: ${e.message}`)
  }
}
if (!ok) {
  console.error('\n✗ Não consegui conectar. Aplique o schema manualmente:')
  console.error('  Supabase → SQL Editor → cole o conteúdo de supabase/schema.sql → Run')
  process.exit(1)
}
console.log('✓ schema aplicado')
