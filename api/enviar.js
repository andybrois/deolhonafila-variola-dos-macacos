// Chamado pelo relógio do banco. O segredo é conferido dentro do banco.
import webpush from 'web-push';
import { rpc } from './_banco.js';
import { buscarDoses } from './_doses.js';
import { porDistancia } from '../public/comum.js';

export function mensagem(unidades, a) {
  if (!unidades) return { titulo: 'Tem dose? Não consegui consultar', corpo: 'O site da Prefeitura não respondeu agora. Toque para tentar de novo.' };
  const com = porDistancia(unidades, a).filter((u) => u.status === 'sim' && u.deHoje !== false);
  if (!com.length) return a.sempre ? { titulo: 'Tem dose? Ainda não', corpo: 'Nenhuma unidade informou dose nesta consulta.' } : null;
  const [p, ...r] = com;
  return {
    titulo: `Tem dose: ${p.nome}`,
    corpo: `${p.end}, a cerca de ${Math.max(1, Math.round(p.km))} km.` + (p.fila ? ` ${p.fila[0] + p.fila.slice(1).toLowerCase()}.` : '') + (r.length ? ` Mais ${r.length} com dose.` : ''),
  };
}

export default async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  let avisos;
  try { avisos = await rpc('td_pegar', { p_segredo: String(req.headers['x-segredo'] || '') }); }
  catch (e) { return res.status(e.status >= 400 && e.status < 500 ? 401 : 502).json({ erro: 'recusado' }); }
  if (!avisos?.length) return res.status(200).json({ enviados: 0 });
  let unidades = null;
  try { unidades = await buscarDoses(); } catch (e) { console.error('filometro:', e?.cause?.code || e?.message); }
  const opcoes = { TTL: 3000, urgency: 'high', timeout: 8000, vapidDetails: { subject: process.env.SITE_URL, publicKey: process.env.VAPID_PUBLICA, privateKey: process.env.VAPID_PRIVADA } };
  let enviados = 0, falhas = 0;
  for (let i = 0; i < avisos.length; i += 25) {
    await Promise.all(avisos.slice(i, i + 25).map(async (a) => {
      const m = mensagem(unidades, a);
      if (!m) return;
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(m), opcoes);
        enviados++;
      } catch (e) {
        falhas++;
        if (e.statusCode === 404 || e.statusCode === 410) await rpc('td_apagar', { p_id: a.id }).catch(() => {});
      }
    }));
  }
  res.status(200).json({ enviados, falhas, consulta: !!unidades });
}
