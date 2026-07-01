// Parâmetros do cockpit. A comissão alimenta o mark-to-market das posições
// abertas — ajuste para a comissão REAL da sua conta Betfair (um dos "portões"
// do brief). Ex.: 0.065 = 6,5%.
export const COMISSAO_RATE = 0.065

// Cor por estratégia (curva de equity / stats). Fallback determinístico.
const PALETA = ['#38bdf8', '#a78bfa', '#f59e0b', '#34d399', '#fb7185', '#e879f9']
export function corEstrategia(nome: string): string {
  let h = 0
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0
  return PALETA[h % PALETA.length]
}
