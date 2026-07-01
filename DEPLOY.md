# Deploy — Dashboard (cockpit) na Vercel

O **cockpit** é um SPA estático (Vite/React) que lê o Supabase pela anon key + RLS.
Vai pra Vercel. O **worker NÃO** — é 24/7 com socket persistente; Vercel é efêmero.
Worker fica no Fly.io/Railway (ver seção no fim).

## Passo a passo (GitHub → Vercel, auto-deploy)

### 1. Enviar o código pro GitHub
O remote já está configurado (`origin` → `leobergtrader-dev/BETFAIRTRADE`). Só falta o push:
```bash
git push -u origin main
```
> Dica de segurança: considere tornar o repo **privado** (Settings → General → Change
> visibility). A Vercel faz deploy de repo privado normalmente.

### 2. Conectar na Vercel
1. https://vercel.com → **Add New… → Project** → importe o repo `BETFAIRTRADE`.
2. Em **Root Directory**, selecione **`cockpit`** (importante — o site está na subpasta).
3. Framework: **Vite** (detectado automático). Build/Output já vêm do `cockpit/vercel.json`.

### 3. Variáveis de ambiente (na Vercel, aba Environment Variables)
O `.env.local` **não** vai no repo, então configure na Vercel (ambiente Production):

| Nome | Valor |
|---|---|
| `VITE_SUPABASE_URL` | `https://zcttldglsvvnvxadrayi.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | a **anon** key do Supabase (Settings → API) |

> Só a **anon** key. **Nunca** ponha a service_role nem a senha do banco na Vercel — o
> dashboard é 100% leitura e o bundle é público.

### 4. Deploy
Clique **Deploy**. Cada `git push` na `main` republica sozinho.

## Acesso
O dashboard fica **público** (quem tiver o link vê os dados de paper/fake, protegidos por
RLS de leitura). Para travar de verdade depois: Supabase Auth + RLS por usuário (um gate de
senha só no front seria cosmético, pois a anon key no bundle ainda alcança os dados).

## Alternativa: deploy por CLI (sem GitHub)
```bash
cd cockpit
vercel login            # abre o browser
vercel                  # primeiro deploy (preview) — confirme os defaults
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel --prod           # publica em produção
```

## Worker 24/7 (fora da Vercel)
O worker (`worker/`) precisa de um host que rode processos longos. Opções baratas:
Fly.io ou Railway. Variáveis: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WORKER_MODE`
e (no modo real) as `BETFAIR_*`. Posso preparar o Dockerfile/`fly.toml` quando quiser.
