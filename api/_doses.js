import { normalizar } from '../public/comum.js';
export async function buscarDoses() {
  const url = process.env.FILOMETRO_URL || 'https://deolhonafila-api.smsprefeiturasp.com.br/api/dados';
  let erro;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return normalizar(await r.json());
    } catch (e) { erro = e; }
  }
  throw erro;
}
